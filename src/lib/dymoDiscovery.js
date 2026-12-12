import { initializeDymoFramework } from '@/lib/dymoFramework';

// Let the vendor SDK perform StatusConnected -> initialize -> GetPrinters.
// Printing uses this same initialized SDK, not a second guessed endpoint.
export default async function discoverDymoPrinter(interactive = false) {
  let answered = false;
  try {
    const sdk = await initializeDymoFramework(interactive);
    answered = true;
    const collection = await sdk.getPrintersAsync();
    const printers = Array.from(collection || []).filter(printer => printer.printerType === 'LabelWriterPrinter');
    const selected = printers.find(printer => printer.isConnected && /550/i.test(printer.name))
      || printers.find(printer => printer.isConnected)
      || printers.find(printer => /550/i.test(printer.name)) || printers[0];
    return {
      target: selected ? { base: 'dymo-connect-framework', printer: selected.name } : null,
      answered,
      error: selected ? '' : 'The page connected to DYMO Connect, but no LabelWriter was listed.',
    };
  } catch (error) {
    return { target: null, answered, error: error.message };
  }
}