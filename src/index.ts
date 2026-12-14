import { config } from './config.js';
import { createApp } from './server/app.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`pr-sentinel listening on :${config.port} (${config.nodeEnv})`);
});
