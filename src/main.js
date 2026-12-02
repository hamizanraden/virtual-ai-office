import './styles/main.css';
import { createOfficeGame } from './game/createGame.js';
import { initOfficeUI } from './ui/officeUI.js';

const bridge = initOfficeUI();
createOfficeGame('game-container', bridge);
