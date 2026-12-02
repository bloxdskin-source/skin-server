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

  if (url.pathname === "/health") {
    res.writeHead(200);
    return res.end(JSON.stringify({ status: "ok" }));
  }

  if (!id && !username) {
    res.writeHead(400);
    return res.end(JSON.stringify({ error: "Укажите ?id=168226 или ?username=НИК" }));
  }

  // Точные заголовки из браузера — ключевой момент: content-type: text/plain!
  const apiHeaders = {
    "accept": "application/json",
    "accept-language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
    "content-type": "text/plain",
    "Origin": "https://bloxd.io",
    "Referer": "https://bloxd.io/",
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

  async function fetchProfile(contentsObj) {
    const response = await fetch("https://social12.bloxd.io/social/get-player-profile", {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify({
        metricsCookies: defaultMetrics,
        contents: contentsObj
      })
    });
    const text = await response.text();
    return { ok: response.ok, status: response.status, text };
  }

  try {
    let result = null;

    if (id) {
      result = await fetchProfile({ playerUrlId: String(id) });
    } else if (username) {
      // Проверяем варианты передачи ника в get-player-profile
      const payloads = [
        { playerUrlId: username },
        { playerName: username },
        { name: username }
      ];

      for (const payload of payloads) {
        const attempt = await fetchProfile(payload);
        result = attempt;
        if (attempt.ok && !attempt.text.includes('"isError":true')) {
          break;
        }
      }
    }

    if (!result || !result.ok) {
      res.writeHead(502);
      return res.end(JSON.stringify({
        step: "get_profile",
        status: result?.status,
        details: result?.text?.slice(0, 400)
      }));
    }

    const data = JSON.parse(result.text);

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
