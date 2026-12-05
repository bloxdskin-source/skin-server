import http from "node:http";

const PORT = process.env.PORT || 3000;

const apiHeaders = {
  "accept": "application/json",
  "accept-language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
  "content-type": "text/plain",
  "Origin": "https://bloxd.io",
  "Referer": "https://bloxd.io",
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
};

// Ваши куки (если они перестанут работать, их нужно будет обновить из браузера)
const defaultMetrics = {
  "3PAPISID": "N/A",
  "1PAPISID": "N/A",
  "3PSID": "N/A",
  "1PSID": "N/A",
  "3PSIDMC": "GJ_g4EdCubM-7qPSLMOy7XIRP8s8SgPl9pDDoWapImh4FJbDD6voxWOGjucS7n_Sz4vGzQ2Qz5nR6sS3aovEDkNj5SRIkF5y4Quurp_ChKuHiATkMOzPiU-ZLPv5KCc223jR1B5xArG0Vhtg5gHx3Shw2wSKd7pAum5WND7AEv5HbAgZ8GExFLBcd6xBcx-uDF0ms9jnANv5Cpv4VvyRAXnCXNvYf-gxKOUggxwHcGRgXVzO0ZpIWsuzcp",
  "3PSIDMCPP": "ztJ9nmiMPMJ36O6FRM37314CiB3l3XUf8BJb.ztJUTB3l31yRHeU2iOVldXsOd_4OPS8CQXbq5L373eV_Im96zfgy3rvM56Cqdyysd_8d3MwMie8FIQytTfsNie8yneFUTY9c3rUci18yABJUTYC-ie8OLfgBHfsyTh_-Tm8tHf4UnYaMPeT9nNsyABJXZfsrnKJX6Ys-im6MP17MTK8Unm4JTNRMPy2IjLwMie8FIQytTfshZfsrnKJX5QscZfTUINXMPeT9nNsyABJ9iNggIN4yiK4yTB3lTeV7iY6731Tyi1sUnYaMPrh73ey9IB3lRdiCsr3OPS6YRBwMTf9w3rvFsOXYRr5tRdHwABJ9IQ5MPMJMnmbaTBgrnmyyn15MABJUiKRMPMJMnmbaTBg9imXMABJOIQ3MPMJMnmbaTBgrnmyyn15Mj5.-lNV8wpVfihpBd3HU-EIp6SxmExkKwi2fjtS73wanCOwoNbqTuVqIR3nwpFEvfqfvPJWNTDHcoWPA7PCRjKOnE",
  "3PSIDMCSP": "1j0f03K6J009m01000001j0010s17wILM90p0q000R00tsw10B000J00bW70"
};

/**
 * Поиск ID через редирект (работает только на сервере, так как нет CORS)
 */
async function resolveUsernameToId(username) {
  const url = `https://bloxd.io/player/${encodeURIComponent(username)}`;
  
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'manual', // Запрещаем автоматический переход
    headers: {
      'User-Agent': apiHeaders['User-Agent']
    }
  });

  // Если сервер ответил 301 редиректом
  if (response.status === 301 || response.status === 302) {
    const location = response.headers.get('location');
    if (location) {
      const match = location.match(/\/player\/(\d+)\//);
      if (match && match[1]) {
        return match[1];
      }
    }
  }
  
  throw new Error(`Не удалось найти ID для игрока ${username}. Статус: ${response.status}`);
}

/**
 * Получение профиля по ID
 */
async function getProfileById(playerUrlId) {
  // ИСПРАВЛЕННЫЙ URL: используем social8.bloxd.io
  const res = await fetch("https://social8.bloxd.io/social/get-player-profile", {
    method: "POST",
    headers: apiHeaders,
    body: JSON.stringify({
      metricsCookies: defaultMetrics, // Если ругается на куки, можно попробовать пустой массив []
      contents: { playerUrlId: String(playerUrlId) }
    })
  });

  if (!res.ok) {
    throw new Error(`Ошибка профиля Bloxd: ${res.status}`);
  }

  return await res.json();
}

const server = http.createServer(async (req, res) => {
  // Разрешаем CORS для вашего фронтенда
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Content-Type", "application/json;charset=UTF-8");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const id = url.searchParams.get("id");
  const username = url.searchParams.get("username");

  if (url.pathname === "/health") {
    res.writeHead(200);
    return res.end(JSON.stringify({ status: "ok" }));
  }

  if (!id && !username) {
    res.writeHead(400);
    return res.end(JSON.stringify({ error: "Укажите ?username=НИК или ?id=168226" }));
  }

  try {
    let playerUrlId = id;

    if (!playerUrlId && username) {
      // Если передан ник, сначала узнаем ID
      playerUrlId = await resolveUsernameToId(username);
    }

    // Запрашиваем профиль
    const data = await getProfileById(playerUrlId);

    res.writeHead(200);
    res.end(
      JSON.stringify(
        {
          name: data.player?.name,
          urlId: data.player?.urlId,
          cosmetics: data.player?.cosmetics,
          stats: {
            totalPlayMinutes: data.player?.totalPlayMinutes,
            accountCreatedAt: data.player?.accountCreatedAt
          }
        },
        null,
        2
      )
    );
  } catch (err) {
    console.error("Ошибка сервера:", err.message);
    res.writeHead(502);
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`Proxy server running on port ${PORT}`);
});
