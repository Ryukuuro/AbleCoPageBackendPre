describe('api configuration', () => {
  const original = process.env.REACT_APP_BACKEND_URL;

  afterEach(() => {
    jest.resetModules();
    if (original === undefined) {
      delete process.env.REACT_APP_BACKEND_URL;
    } else {
      process.env.REACT_APP_BACKEND_URL = original;
    }
  });

  it('uses the local backend by default when no env var is set', () => {
    delete process.env.REACT_APP_BACKEND_URL;

    const api = require('./api').default;

    expect(api.defaults.baseURL).toBe('http://localhost:8001');
  });
});
