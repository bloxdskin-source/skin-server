import http from "node:http";

const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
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

  // Главная проверка, чтобы Render видел, что сервер жив
  if (url.pathname === "/health") {
    res.writeHead(200);
    return res.end(JSON.stringify({ status: "ok" }));
  }

  if (!id && !username) {
    res.writeHead(400);
    return res.end(JSON.stringify({ error: "Укажите ?id=168226 или ?username=НИК" }));
  }

  const apiHeaders = {
    "Content-Type": "application/json",
    "Origin": "https://bloxd.io",
    "Referer": "https://bloxd.io",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  };

  const defaultMetrics = {
    "3PAPISID": "N/A",
    "1PAPISID": "N/A",
    "3PSID": "N/A",
    "1PSID": "N/A",
    "3PSIDMC": "N/A",
    "3PSIDMCPP": "N/A",
    "3PSIDMCSP": "N/A"
  };

  try {
    let playerUrlId = id;

    // Шаг 1: Поиск ID по нику (если ID не передан напрямую)
    if (!playerUrlId && username) {
      const searchRes = await fetch("https://bloxd.io", {
        method: "POST",
        headers: apiHeaders,
        body: JSON.stringify({
          metricsCookies: defaultMetrics,
          contents: { playerName: username }
        })
      });

      const searchText = await searchRes.text();
      if (searchRes.ok) {
        const searchData = JSON.parse(searchText);
        playerUrlId = searchData.urlId || searchData.playerUrlId;
      } else {
        res.writeHead(502);
        return res.end(JSON.stringify({
          step: "resolve_username",
          status: searchRes.status,
          details: searchText.slice(0, 300)
        }));
      }
    }

    if (!playerUrlId) {
      res.writeHead(404);
      return res.end(JSON.stringify({ error: "Игрок не найден" }));
    }

    // Шаг 2: Получаем профиль и скин по playerUrlId
    const profileRes = await fetch("https://bloxd.io", {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({
        metricsCookies: defaultMetrics,
        contents: { playerUrlId: String(playerUrlId) }
      })
    });

    const profileText = await profileRes.text();

    if (!profileRes.ok) {
      res.writeHead(502);
      return res.end(JSON.stringify({
        step: "get_profile",
        status: profileRes.status,
        details: profileText.slice(0, 300)
      }));
    }

    const data = JSON.parse(profileText);

    res.writeHead(200);
    res.end(JSON.stringify({
      name: data.player?.name,
      urlId: data.player?.urlId,
      cosmetics: data.player?.cosmetics
    }, null, 2));

  } catch (err) {
    res.writeHead(500);
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
