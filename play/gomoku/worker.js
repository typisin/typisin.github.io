import { chooseMove } from './engine.js';

// Worker lifetime is one computer turn, so Undo can abort a deep search.
self.onmessage = ({data}) => self.postMessage(chooseMove(data.board,2,data.skill));
