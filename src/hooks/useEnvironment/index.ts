// The server has no window, so it takes the host from the site's address, and from localhost when there is none (dev, e2e).
const getHostname = () =>
  import.meta.env.SSR ? new URL(process.env.SITE_URL ?? 'http://localhost').hostname : window.location.hostname;

export const useEnvironment = () => {
  const hostname = getHostname();

  return {
    isDev: import.meta.env.DEV || ['localhost', 'jodkehitys'].some((str) => hostname.includes(str)),
    isTst: hostname.includes('jodtestaus'),
    isPrd: !['localhost', 'jodkehitys', 'jodtestaus'].some((str) => hostname.includes(str)),
  };
};
