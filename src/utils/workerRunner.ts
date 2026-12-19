export interface WorkerTask<TInput, TOutput> {
  workerScript: string;
  payload: TInput;
  onProgress?: (progress: number, message: string) => void;
}

export function runInWorker<TInput, TOutput>({
  workerScript,
  payload,
  onProgress,
}: WorkerTask<TInput, TOutput>): { promise: Promise<TOutput>; cancel: () => void } {
  let worker: Worker | null = null;
  let cancelFn = () => {};

  const promise = new Promise<TOutput>((resolve, reject) => {
    try {
      const blob = new Blob([workerScript], { type: 'application/javascript' });
      const workerUrl = URL.createObjectURL(blob);
      worker = new Worker(workerUrl);

      cancelFn = () => {
        if (worker) {
          worker.terminate();
          worker = null;
        }
        URL.revokeObjectURL(workerUrl);
        reject(new Error('Operation cancelled by user.'));
      };

      worker.onmessage = (event: MessageEvent) => {
        const { type, progress, message, result, error } = event.data;

        if (type === 'PROGRESS') {
          if (onProgress) {
            onProgress(progress || 0, message || '');
          }
        } else if (type === 'SUCCESS') {
          if (worker) {
            worker.terminate();
            worker = null;
          }
          URL.revokeObjectURL(workerUrl);
          resolve(result);
        } else if (type === 'ERROR') {
          if (worker) {
            worker.terminate();
            worker = null;
          }
          URL.revokeObjectURL(workerUrl);
          reject(new Error(error || 'Unknown worker error'));
        }
      };

      worker.onerror = (err) => {
        if (worker) {
          worker.terminate();
          worker = null;
        }
        URL.revokeObjectURL(workerUrl);
        reject(new Error(err.message || 'Worker execution failed'));
      };

      worker.postMessage(payload);
    } catch (err: any) {
      reject(err);
    }
  });

  return { promise, cancel: cancelFn };
}
