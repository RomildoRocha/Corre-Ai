// O google-services.json fica guardado no Expo, porque este repositório é público.
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON },
});
