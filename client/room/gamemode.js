import { Color } from 'pixel_combats/basic';
import {
    Teams, Spawns, Ui, Chat, Timers
} from 'pixel_combats/room';

// ===== КОМАНДЫ =====

Teams.Add('Blue', 'Синие', new Color(0, 0, 1, 0));
Teams.Add('Red', 'Красные', new Color(1, 0, 0, 0));

Teams.Get('Blue').Spawns.SpawnPointsGroups.Add(1);
Teams.Get('Red').Spawns.SpawnPointsGroups.Add(2);

Teams.OnRequestJoinTeam.Add((player, team) => {
    team.Add(player);
});

Teams.OnPlayerChangeTeam.Add(player => {
    player.Spawns.Spawn();
});

Spawns.GetContext().RespawnTime.Value = 3;

// ===== ИНТЕРФЕЙС =====

const ui = Ui.GetContext();
const timer = Timers.GetContext().Get('quiz_round');

ui.MainTimerId.Value = timer.Id;
ui.Hint.Value = 'FOCUS QUIZ | Напиши /quiz';

// ===== БАЗА ВОПРОСОВ =====
// Вопрос, правильный ответ

const questions = [
    ['Столица России?', 'москва'],
    ['Сколько планет в Солнечной системе?', '8'],
    ['Сколько будет 7 × 8?', '56'],
    ['Самая большая планета?', 'юпитер'],
    ['Сколько дней в високосном году?', '366'],
    ['Столица Японии?', 'токио'],
    ['Сколько сторон у шестиугольника?', '6'],
    ['Как называется спутник Земли?', 'луна'],
    ['Сколько будет 12 × 12?', '144'],
    ['Столица Франции?', 'париж'],
    ['Сколько секунд в минуте?', '60'],
    ['Какой океан самый большой?', 'тихий'],
    ['Сколько будет 100 / 4?', '25'],
    ['На какой планете мы живём?', 'земля'],
    ['Сколько букв в русском алфавите?', '33'],
    ['Столица Италии?', 'рим'],
    ['Сколько будет 9 × 9?', '81'],
    ['Какая планета называется красной?', 'марс'],
    ['Сколько часов в сутках?', '24'],
    ['Сколько будет 15 + 27?', '42']
];

// ===== ПЕРЕМЕННЫЕ ИГРЫ =====

let playing = false;
let round = 0;
let blueScore = 0;
let redScore = 0;
let current = null;
let phase = 'idle';
let deck = [];
let answered = {};

const TOTAL_ROUNDS = 5;
const ROUND_TIME = 20;

// ===== ПЕРЕМЕШИВАНИЕ =====

function shuffle(array) {
    const result = array.slice();

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = result[i];
        result[i] = result[j];
        result[j] = temp;
    }

    return result;
}

// ===== НОВЫЙ РАУНД =====

function nextRound() {
    round++;
    answered = {};
    current = deck[round - 1];
    phase = 'question';

    ui.Hint.Value =
        'РАУНД ' + round + '/' + TOTAL_ROUNDS +
        ' | ' + current[0] +
        ' | Ответ: /a ответ' +
        ' | Синие ' + blueScore +
        ':' + redScore + ' Красные';

    timer.Restart(ROUND_TIME);
}

// ===== КОНЕЦ МАТЧА =====

function finishGame() {
    playing = false;
    phase = 'idle';

    let winner = 'НИЧЬЯ!';

    if (blueScore > redScore) {
        winner = 'ПОБЕДИЛИ СИНИЕ!';
    } else if (redScore > blueScore) {
        winner = 'ПОБЕДИЛИ КРАСНЫЕ!';
    }

    ui.Hint.Value =
        winner + ' | ' + blueScore + ':' + redScore +
        ' | Новая игра: /quiz';
}

// ===== ЗАПУСК =====

function startGame() {
    if (playing) return;

    playing = true;
    round = 0;
    blueScore = 0;
    redScore = 0;
    answered = {};
    deck = shuffle(questions);

    nextRound();
}

// ===== ТАЙМЕР =====

Timers.GetContext().OnTimer.Add(t => {
    if (t.Id !== 'quiz_round' || !playing) return;

    if (phase === 'question') {
        phase = 'result';

        ui.Hint.Value =
            'Ответ: ' + current[1] +
            ' | Синие ' + blueScore +
            ':' + redScore + ' Красные';

        timer.Restart(5);

    } else if (phase === 'result') {
        if (round >= TOTAL_ROUNDS) {
            finishGame();
        } else {
            nextRound();
        }
    }
});

// ===== КОМАНДЫ ЧАТА =====

Chat.OnMessage.Add(message => {
    if (!message.Text || message.Sender === 0) return;

    const msg = message.Text.trim().toLowerCase();

    if (msg === '/quiz') {
        startGame();
        return;
    }

    if (!playing || phase !== 'question') return;

    if (!msg.startsWith('/a ')) return;

    const team = message.TeamId;
    if (team !== 'Blue' && team !== 'Red') return;

    const id = String(message.Sender);

    // Один ответ на игрока за раунд
    if (answered[id]) return;

    answered[id] = true;

    const answer = msg.slice(3).trim();

    if (answer !== current[1]) return;

    if (team === 'Blue') {
        blueScore++;
    } else {
        redScore++;
    }

    ui.Hint.Value =
        'ПРАВИЛЬНО! ' +
        '| Синие ' + blueScore +
        ':' + redScore + ' Красные' +
        ' | Раунд ' + round;
});
