// Toma app.json tal cual. Si EXPO_BASE_URL viene definida (por ejemplo "/gestion-ripiera" para GitHub Pages),
// la versión web se arma para vivir en esa subcarpeta del sitio. Sin la variable, todo sigue igual que antes.
module.exports = ({ config }) => {
  const base = process.env.EXPO_BASE_URL;
  if (!base) return config;
  return { ...config, experiments: { ...config.experiments, baseUrl: base } };
};
