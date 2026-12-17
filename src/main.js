import { Engine } from './engine.js';
import { TitleScene } from './scenes/title.js';

const engine = new Engine(document.getElementById('game'));
engine.go(new TitleScene());
engine.start();
