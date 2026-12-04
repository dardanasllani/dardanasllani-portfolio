// The header's Full scan button and the lazy scanner engine talk through these
// window events, so the button never has to import the engine.
export const SCANNER_READY = 'scanner:ready'
export const SCANNER_TOGGLE = 'scanner:toggle'
export const SCANNER_STATE = 'scanner:state'

export type ScannerStateDetail = { full: boolean }
