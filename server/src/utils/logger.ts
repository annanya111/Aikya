// Safe logger: never log raw media, chat contents, full SDP bodies, or secret tokens.
export const logger = {
  info(message: string, meta?: Record<string, string | number | boolean | null>) {
    if (process.env['NODE_ENV'] === 'test') return;
    if (meta) {
      console.info(`[aikya-server] ${message}`, meta);
    } else {
      console.info(`[aikya-server] ${message}`);
    }
  },
  warn(message: string, meta?: Record<string, string | number | boolean | null>) {
    if (process.env['NODE_ENV'] === 'test') return;
    if (meta) {
      console.warn(`[aikya-server] ${message}`, meta);
    } else {
      console.warn(`[aikya-server] ${message}`);
    }
  },
  error(message: string, err?: unknown) {
    const safeDetail = err instanceof Error ? err.message : 'Unexpected error';
    console.error(`[aikya-server] ${message}: ${safeDetail}`);
  },
};
