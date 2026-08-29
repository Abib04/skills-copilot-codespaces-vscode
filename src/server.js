require('dotenv').config();
const createApp = require('./app');
const logger = require('./utils/logger');

const app = createApp();
const port = Number(process.env.PORT || 3000);

app.listen(port, () => {
  logger.info('UMKM Autopilot server started', { port });
});
