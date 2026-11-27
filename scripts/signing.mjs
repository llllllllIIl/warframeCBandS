export function signingConfiguration(required = false, env = process.env) {
  const hasCertificate = Boolean(env.WIN_CSC_LINK || env.CSC_LINK);
  if (required && !hasCertificate)
    throw new Error(
      "Signed build requires WIN_CSC_LINK (or CSC_LINK) and its certificate password in WIN_CSC_KEY_PASSWORD. Configure a trusted code-signing certificate; no certificate is generated or installed by this project.",
    );
  return {
    forceCodeSigning: required,
    win: {
      signExecutable: hasCertificate,
      ...(hasCertificate
        ? {
            signtoolOptions: {
              signingHashAlgorithms: ["sha256"],
              rfc3161TimeStampServer: "http://timestamp.digicert.com",
            },
          }
        : {}),
    },
  };
}
