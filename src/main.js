import { GameEngine } from './engine.js';
import { FjordEnvironment } from './environment.js';

const canvas = document.getElementById('gameCanvas');
const engine = new GameEngine(canvas);
const fjord = new FjordEnvironment();

engine.addSystem(fjord);
engine.start();
