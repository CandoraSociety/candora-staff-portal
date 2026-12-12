import { initializeDymoFramework, invalidateDymoFramework } from '@/lib/dymoFramework';
import dymoDeadline from '@/lib/dymoDeadline';
import { noteDymoStep } from '@/lib/dymoConnectionReport';

// Let the vendor SDK perform StatusConnected -> initialize -> GetPrinters.
// Printing uses this same initialized SDK, not a second guessed endpoint.
export default async function discoverDymoPrinter(interactive = false) {
  let answered = false;
  try {
    const sdk = await initializeDymoFramework(interactive);
    answered = true;
    noteDymoStep('printer-list', 'requesting');
    const collection = await dymoDeadline(
      sdk.getPrintersAsync(), 12000,
      'DYMO started, but its printer list did not arrive. No labels were sent; Connect printer can try again.',
    );
    if (!collection) throw new Error('DYMO replied, but the connection library could not read its printer list. This does not mean that no printer is installed.');
    const printers = Array.from(collection.byIndex || collection).filter(printer => printer.printerType === 'LabelWriterPrinter');
    noteDymoStep('printer-list', collection ? 'received' : 'invalid-response', `${printers.length} LabelWriter printers`);
    const selected = printers.find(printer => printer.isConnected && /550/i.test(printer.name))
      || printers.find(printer => printer.isConnected)
      || printers.find(printer => /550/i.test(printer.name)) || printers[0];
    return {
      target: selected ? { base: 'dymo-connect-framework', printer: selected.name } : null,
      answered,
      error: selected ? '' : 'The page connected to DYMO Connect, but no LabelWriter was listed.',
    };
  } catch (error) {
    noteDymoStep(answered ? 'printer-list' : 'connection-initialization', 'failed', `${error.name}: ${error.message}`);
    invalidateDymoFramework();
    return { target: null, answered, error: error.message };
  }
}