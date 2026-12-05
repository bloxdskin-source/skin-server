import http from "node:http";

const PORT = 3000;

const apiHeaders = {
  "accept": "application/json",
  "content-type": "text/plain",
  "Origin": "https://bloxd.io",
  "Referer": "https://bloxd.io",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
};

// ⚠️ ВАШИ КУКИ (теперь в виде объекта, а не массива!)
const myCookiesObject = {
  "3PAPISID": "N/A",
  "1PAPISID": "N/A",
  "3PSID": "N/A",
  "1PSID": "N/A",
  "3PSIDMC": "G4_g4EdCM1M-7VP4QMOyZXIRPeo8SgPl9aDDn_ap3mq0FJ5DD6RoxW2GyucS7n_Sz4TozQ2Qp0nR6GS3aovED6NjGoRGkF5c4Quurp_IhKU7iLske6zjiU-pLPv5KCcy23jn8B5xArG0Vhtg5gHa3Shw2wSKO7pAumTWND7AEv5HbAgZ8GExFLBcd6xkc9-u7F0wW9RnASv5Cpv4Dv9RAXq9XNOVf-gxKOUggxwHcGRgXVHy0ByIWsN5cp",
  "3PSIDMCPP": "ztJ9nmiMPMJ36O6FRM37314CiB3l3XUf8BJb.ztJUTB3l3es4s8JK8O9w6Oy-s1sNTdEC51XtdB373eV_Im96zfgy3rvM56Cqdyysd_8d3MwMie8FIQytTfsNie8yneFUTY9c3rUci18yABJUTYC-ie8OLfgBHfsyTh_-Tm8tHf4UnYaMPeT9nNsyABJXZfsrnKJX6Ys-im6MP17MTK8Unm4JTNRMPy2IjLwMie8FIQytTfshZfsrnKJX5QscZfTUINXMPeT9nNsyABJ9iNggIN4yiK4yTB3lTeV7iY6731Tyi1sUnYaMPrh73ey9IB3lRdiCsr6wRd6cRMwMTf9w3rvFsOXYsdE_Rd5tABJ9IQ5MPMJMnmbaTBgrnmyyn15MABJUiKRMPMJMnmbaTBg9imXMABJOIQ3MPMJMnmbaTBgrnmyyn15Mj5.8AsMIC1VfYKEHDUrph4-IMTikaSPqoDOZbz5EcxpMTAuEryVkzj-WSpL3h5LNGIgIM0Fkz3tylQ062yL22WFik",
  "3PSIDMCSP": "1j0f03K6J009m11000001j0010s17wILM90p0q000R00tsw10B000J01bW70"
};

// 1. Получаем ID через 301 редирект (это работает безотказно на сервере)
async function resolveUsernameToId(username) {
  const url = `https://bloxd.io/player/${encodeURIComponent(username)}`;
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'manual', 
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

// 2. Получаем профиль строго по структуре из браузера
async function getProfileById(playerUrlId) {
  // Формируем строку Cookie для заголовков (просто объединяем ключи и значения)
  const cookieString = Object.entries(myCookiesObject)
    .map(([key, value]) => `${key}=${value}`)
    .join("; ");

  const res = await fetch("https://social8.bloxd.io/social/get-player-profile", {
    method: "POST",
    headers: {
      ...apiHeaders,
      "Cookie": cookieString
    },
    // Отправляем в точности такую же структуру, как на вашем скриншоте
    body: JSON.stringify({
      metricsCookies: myCookiesObject, // Объект!
      contents: { playerUrlId: String(playerUrlId) }
    })
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Ошибка API (${res.status}): ${errorText}`);
  }
  return await res.json();
}

// HTTP Сервер для вашего HTML
const server = http.createServer(async (req, res) => {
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
    console.log(`Профиль загружен!`);
    
    res.writeHead(200);
    res.end(JSON.stringify(data.player, null, 2));
  } catch (err) {
    console.error("Ошибка:", err.message);
    res.writeHead(502);
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`✅ Сервер запущен!`);
});
