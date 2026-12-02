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
    "3PSIDMC": "GJ_g4EdCubM-7qPSLMOy7XIRP8s8SgPl9pDDoWapImh4FJbDD6voxWOGjucS7n_Sz4vGzQ2Qz5nR6sS3aovEDkNj5SRIkF5y4Quurp_ChKuHiATkMOzPiU-ZLPv5KCc223jR1B5xArG0Vhtg5gHx3Shw2wSKd7pAum5WND7AEv5HbAgZ8GExFLBcd6xBcx-uDF0ms9jnANv5Cpv4VvyRAXnCXNvYf-gxKOUggxwHcGRgXVzO0ZpIWsuzcp",
    "3PSIDMCPP": "ztJ9nmiMPMJ36O6FRM37314CiB3l3XUf8BJb.ztJUTB3l31yRHeU2iOVldXsOd_4OPS8CQXbq5L373eV_Im96zfgy3rvM56Cqdyysd_8d3MwMie8FIQytTfsNie8yneFUTY9c3rUci18yABJUTYC-ie8OLfgBHfsyTh_-Tm8tHf4UnYaMPeT9nNsyABJXZfsrnKJX6Ys-im6MP17MTK8Unm4JTNRMPy2IjLwMie8FIQytTfshZfsrnKJX5QscZfTUINXMPeT9nNsyABJ9iNggIN4yiK4yTB3lTeV7iY6731Tyi1sUnYaMPrh73ey9IB3lRdiCsr3OPS6YRBwMTf9w3rvFsOXYRr5tRdHwABJ9IQ5MPMJMnmbaTBgrnmyyn15MABJUiKRMPMJMnmbaTBg9imXMABJOIQ3MPMJMnmbaTBgrnmyyn15Mj5.-lNV8wpVfihpBd3HU-EIp6SxmExkKwi2fjtS73wanCOwoNbqTuVqIR3nwpFEvfqfvPJWNTDHcoWPA7PCRjKOnE",
    "3PSIDMCSP": "1j0f03K6J009m01000001j0010s17wILM90p0q000R00tsw10B000J00bW70"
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
