module.exports = ({ config }) => {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;

  if (
    process.env.EAS_BUILD_PROFILE &&
    (!apiUrl || !apiUrl.startsWith("https://"))
  ) {
    throw new Error(
      "QALQON EAS Build uchun HTTPS EXPO_PUBLIC_API_URL kerak."
    );
  }

  return {
    ...config,
    name: "QALQON",
    slug: "qalqon",
    owner: "elshodbe08",
    extra: {
      ...config.extra,
      apiUrl: apiUrl || null,
    },
  };
};
