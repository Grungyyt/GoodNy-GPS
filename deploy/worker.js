// GoodNy est une application statique : le Worker sert les fichiers du build.
// Les fichiers absents (assets, logos, polices…) doivent répondre 404, pas l'index HTML
// du fallback SPA ; les assets hachés par Vite sont mis en cache un an.
const FILE_EXTENSION = /\.(?!html?$)[a-z0-9]+$/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const response = await env.ASSETS.fetch(request);
    const contentType = response.headers.get('content-type') ?? '';
    const expectsFile =
      url.pathname.startsWith('/assets/') || FILE_EXTENSION.test(url.pathname);

    if (expectsFile && response.ok && contentType.includes('text/html')) {
      return new Response('Not found', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
    }

    if (url.pathname.startsWith('/assets/') && response.ok) {
      const headers = new Headers(response.headers);
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    return response;
  },
};
