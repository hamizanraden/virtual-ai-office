import './styles/main.css';
import { createOfficeGame } from './game/createGame.js';
import { officeDataService } from './services/officeDataService.js';
import { initOfficeUI } from './ui/officeUI.js';

const bridge = initOfficeUI();
createOfficeGame('game-container', bridge);
officeDataService.startBackendSync(4000);
