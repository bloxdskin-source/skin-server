import http from "node:http";

const PORT = 3000;

const apiHeaders = {
  "accept": "application/json",
  "content-type": "text/plain",
  "Origin": "https://bloxd.io",
  "Referer": "https://bloxd.io",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
};

// Функция получения ID (через редирект на сервере)
async function resolveUsernameToId(username) {
  const url = `https://bloxd.io/player/${encodeURIComponent(username)}`;
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'manual', // Читаем редирект вручную
    headers: { 'User-Agent': apiHeaders['User-Agent'] }
  });

  if (response.status === 301 || response.status === 302) {
    const location = response.headers.get('location');
    if (location) {
      const match = location.match(/\/player\/(\d+)\//);
      if (match && match[1]) return match[1];
    }
  }
  throw new Error(`Игрок ${username} не найден`);
}

// Функция получения профиля
async function getProfileById(playerUrlId) {
  const res = await fetch("https://social8.bloxd.io/social/get-player-profile", {
    method: "POST",
    headers: apiHeaders,
    body: JSON.stringify({
      metricsCookies: [], // Если тут будет 401, вставьте куки из браузера
      contents: { playerUrlId: String(playerUrlId) }
    })
  });

  if (!res.ok) throw new Error(`Ошибка API: ${res.status}`);
  return await res.json();
}

// Сам сервер
const server = http.createServer(async (req, res) => {
  // Разрешаем вашему HTML обращаться к этому серверу
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json;charset=UTF-8");

  const url = new URL(req.url, `http://${req.headers.host}`);
  const username = url.searchParams.get("username");

  if (!username) {
    res.writeHead(400);
    return res.end(JSON.stringify({ error: "Укажите ?username=НИК" }));
  }

  try {
    console.log(`Ищем: ${username}`);
    const playerUrlId = await resolveUsernameToId(username);
    console.log(`ID найден: ${playerUrlId}`);
    
    const data = await getProfileById(playerUrlId);
    
    res.writeHead(200);
    res.end(JSON.stringify(data.player, null, 2));
  } catch (err) {
    console.error("Ошибка:", err.message);
    res.writeHead(404);
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`✅ Сервер запущен! Откройте HTML и ищите игрока.`);
});
