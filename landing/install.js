(() => {
  const button = document.getElementById('online-install');
  const ua = navigator.userAgent;
  const brands = navigator.userAgentData?.brands?.map(item => item.brand) || [];
  const edge = brands.includes('Microsoft Edge') || /Edg(?:A|iOS)?\//.test(ua);
  const chrome = brands.includes('Google Chrome') ||
    (!brands.length && /(?:Chrome|CriOS)\//.test(ua) && !/OPR|Vivaldi|SamsungBrowser|Electron/.test(ua));
  if (!edge && !chrome) return;

  button.href = edge
    ? 'https://microsoftedge.microsoft.com/addons/detail/videotracker/kdokhkcebfbaaiobnknjilhpfjbillie'
    : 'https://chromewebstore.google.com/detail/videotracker/khcbepelehjlhplgepkmapfhcjimgedf';
  button.dataset.umamiEvent = 'install-link';
  button.dataset.umamiEventChannel = edge ? 'edge' : 'chrome';
})();
