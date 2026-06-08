/**
 * Utilitário de log simples para o aplicativo NetTick.
 * Evita o uso de console.log diretamente e centraliza formatações.
 */
export const logger = {
  info: (message: string, ...optionalParams: unknown[]): void => {
    console.log(`[INFO] ${message}`, ...optionalParams);
  },
  warn: (message: string, ...optionalParams: unknown[]): void => {
    console.warn(`[WARN] ${message}`, ...optionalParams);
  },
  error: (message: string, error?: Error, ...optionalParams: unknown[]): void => {
    console.error(`[ERROR] ${message}`, error, ...optionalParams);
  },
};
