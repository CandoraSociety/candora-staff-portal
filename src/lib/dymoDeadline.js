// Bound a connection/read operation, never a print submission: a timed-out
// print must not be retried because the physical label may already exist.
export default function dymoDeadline(operation, milliseconds, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), milliseconds);
    Promise.resolve(operation).then(
      value => { clearTimeout(timer); resolve(value); },
      error => { clearTimeout(timer); reject(error); },
    );
  });
}