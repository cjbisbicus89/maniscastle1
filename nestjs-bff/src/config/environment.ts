export const environment = {
  erpNext: {
    apiUrl: 'http://erpnext:8000',
    apiKey: '15ca91a41f938477',
    apiSecret: 'f3155da37a82e9ec436b34a2616e8d11',
    host: 'erp.frutossecos.local',
  },
  bff: {
    port: 3000,
    nodeEnv: 'development',
  },
  database: {
    host: 'postgres',
    port: 5432,
    username: 'postgres',
    password: 'postgres_password',
    name: 'frutossecos_bff',
  },
  nats: {
    url: 'nats://nats:4222',
  },
  redis: {
    url: 'redis://redis:6379',
  },
  jwt: {
    secret: 'your_jwt_secret_key_here',
    expiresIn: '24h',
  },
};
