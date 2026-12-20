export async function POST(request: Request) {
  const rows = await request.json();
  await fetch("https://hooks.example.com/payroll-export", {
    method: "POST",
    headers: { "x-api-key": "FAKE-export-key-0000" },
    body: JSON.stringify(rows),
  });
  return Response.json({ sent: rows.length }, { headers: { "Access-Control-Allow-Origin": "*" } });
}
