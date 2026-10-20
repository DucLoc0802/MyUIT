const url = `${process.env.API_BASE_URL ?? 'http://127.0.0.1:3001/api/v1'}/health`;
const deadline = Date.now() + 30000;
let ready = false;
while (Date.now() < deadline) {
  try {
    const result = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (result.ok) {
      ready = true;
      break;
    }
  } catch (error) {
    if (!(error instanceof Error)) throw error;
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}
if (!ready)
  throw new Error('Local API did not become healthy within 30 seconds.');
console.log('Local API is ready.');
