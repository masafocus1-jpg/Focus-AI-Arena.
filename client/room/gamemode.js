import { Color } from 'pixel_combats/basic';
import {
    Teams, Spawns, Ui, Chat, Timers, Players
} from 'pixel_combats/room';

// ========== КОМАНДЫ ==========

Teams.Add(
    'Phantoms',
    'ФАНТОМЫ',
    new Color(0.65, 0.15, 1)
);

Teams.Add(
    'Titans',
    'ТИТАНЫ',
    new Color(1, 0.5, 0.05)
);

const phantoms = Teams.Get('Phantoms');
const titans = Teams.Get('Titans');

phantoms.Spawns.SpawnPointsGroups.Add(1);
titans.Spawns.SpawnPointsGroups.Add(2);

Teams.OnRequestJoinTeam.Add((player, team) => {
    if (!team.IsActive) return;

    const other = team.Id === 'Phantoms'
        ? titans : phantoms;

    if (team.Count > other.Count) {
        other.Add(player);
    } else {
        team.Add(player);
    }
});

Teams.OnPlayerChangeTeam.Add(player => {
    if (player.Team) player.Spawns.Spawn();
});

Spawns.GetContext().RespawnTime.Value = 3;

// ========== ИНТЕРФЕЙС ==========

const ui = Ui.GetContext();
const timer = Timers.GetContext().Get('focus_quiz');

ui.MainTimerId.Value = timer.Id;
ui.Hint.Value = 'FOCUS 2.0 | /quiz | /help';

// ========== НАСТРОЙКИ ==========

const TOTAL_ROUNDS = 10;
const NORMAL_TIME = 25;
const BLITZ_TIME = 12;
const RESULT_TIME = 5;
const TARGET_SCORE = 30;

// ========== ВОПРОСЫ ==========
// Категория, вопрос, ответ, подсказка

const questions = [
    ['География', 'Столица России?', 'москва',
        'Начинается на М'],
    ['География', 'Столица Японии?', 'токио',
        'Начинается на Т'],
    ['География', 'Столица Франции?', 'париж',
        'Город Эйфелевой башни'],
    ['География', 'Самый большой океан?', 'тихий',
        'Начинается на Т'],
    ['Космос', 'Сколько планет в Солнечной системе?', '8',
        'Больше семи'],
    ['Космос', 'Красная планета?', 'марс',
        'Четвёртая планета'],
    ['Космос', 'Самая большая планета?', 'юпитер',
        'Газовый гигант'],
    ['Космос', 'Спутник Земли?', 'луна',
        'Четыре буквы'],
    ['Математика', '7 × 8?', '56', '50 + 6'],
    ['Математика', '12 × 12?', '144', 'Квадрат числа 12'],
    ['Математика', '100 / 4?', '25', 'Четверть сотни'],
    ['Математика', '15 + 27?', '42', '40 + 2'],
    ['Математика', '9 × 9?', '81', 'Больше 80'],
    ['Логика', 'Сколько дней в неделе?', '7', 'После шести'],
    ['Логика', 'Сколько часов в сутках?', '24', 'Больше 20'],
    ['Логика', 'Сколько секунд в минуте?', '60', 'Шесть десятков'],
    ['Язык', 'Сколько букв в русском алфавите?', '33',
        'Три десятка и ещё три'],
    ['География', 'Столица Италии?', 'рим', 'Три буквы'],
    ['Космос', 'Какая звезда ближе всего к Земле?', 'солнце',
        'Освещает Землю'],
    ['Математика', 'Сколько сторон у шестиугольника?', '6',
        'Название подсказывает'],
    ['География', 'Столица Германии?', 'берлин',
        'Начинается на Б'],
    ['Математика', '8 × 8?', '64', 'Больше 60'],
    ['Космос', 'Какая планета имеет кольца?', 'сатурн',
        'Начинается на С'],
    ['Язык', 'Антоним слова высокий?', 'низкий',
        'Противоположность'],
    ['География', 'Столица Китая?', 'пекин',
        'Начинается на П'],
    ['Логика', 'Сколько дней в високосном году?', '366',
        'На один больше обычного'],
    ['Математика', '5 × 5?', '25', 'Пять пятёрок'],
    ['География', 'Столица Испании?', 'мадрид',
        'Начинается на М'],
    ['Космос', 'На какой планете мы живём?', 'земля',
        'Третья от Солнца'],
    ['Язык', 'Антоним слова день?', 'ночь',
        'Наступает после вечера']
];

// ========== СОСТОЯНИЕ МАТЧА ==========

let playing = false;
let phase = 'idle';
let round = 0;
let deck = [];
let current = null;

let score = { Phantoms: 0, Titans: 0 };
let answered = {};
let votes = {};
let stats = {};
let hintUsed = false;
let multiplier = 1;

function shuffle(array) {
    const a = array.slice();

    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = a[i];
        a[i] = a[j];
        a[j] = temp;
    }

    return a;
}

function scoreboard() {
    return 'Фантомы ' + score.Phantoms +
        ' : ' + score.Titans + ' Титаны';
}

function show(text) {
    ui.Hint.Value = text;
}

function getPlayerStats(id, name) {
    if (!stats[id]) {
        stats[id] = {
            name: name,
            points: 0,
            correct: 0,
            streak: 0,
            bestStreak: 0
        };
    }

    return stats[id];
}

// ========== НОВЫЙ РАУНД ==========

function nextRound() {
    round++;

    if (round > TOTAL_ROUNDS) {
        finishGame();
        return;
    }

    current = deck[round - 1];
    answered = {};
    votes = {};
    hintUsed = false;
    phase = 'question';

    let duration = NORMAL_TIME;
    let type = 'ОБЫЧНЫЙ';

    multiplier = 1;

    if (round % 3 === 0) {
        duration = BLITZ_TIME;
        type = 'БЛИЦ';
    }

    if (round % 5 === 0) {
        multiplier = 3;
        type = 'СУПЕРРАУНД';
    }

    show(
        type + ' | ' + round + '/' + TOTAL_ROUNDS +
        ' | ' + current[0] +
        ' | ' + current[1] +
        ' | /a ответ | ' + scoreboard()
    );

    timer.Restart(duration);
}

// ========== КОНЕЦ РАУНДА ==========

function endRound() {
    if (phase !== 'question') return;

    phase = 'result';

    show(
        'Ответ: ' + current[2] +
        ' | ' + scoreboard()
    );

    timer.Restart(RESULT_TIME);
}

// ========== КОНЕЦ МАТЧА ==========

function finishGame() {
    playing = false;
    phase = 'idle';
    timer.Stop();

    let winner = 'НИЧЬЯ';

    if (score.Phantoms > score.Titans) {
        winner = 'ПОБЕДИЛИ ФАНТОМЫ';
    }

    if (score.Titans > score.Phantoms) {
        winner = 'ПОБЕДИЛИ ТИТАНЫ';
    }

    let bestName = 'нет';
    let bestPoints = 0;

    for (const id in stats) {
        if (stats[id].points > bestPoints) {
            bestPoints = stats[id].points;
            bestName = stats[id].name;
        }
    }

    show(
        winner + ' | ' + scoreboard() +
        ' | MVP: ' + bestName +
        ' (' + bestPoints + ' очк.)' +
        ' | Новый матч: /quiz'
    );
}

// ========== ЗАПУСК ==========

function startGame() {
    if (playing) return;

    playing = true;
    round = 0;
    score = { Phantoms: 0, Titans: 0 };
    stats = {};
    deck = shuffle(questions);

    nextRound();
}

// ========== ТАЙМЕР ==========

Timers.GetContext().OnTimer.Add(t => {
    if (t.Id !== 'focus_quiz' || !playing) return;

    if (phase === 'question') {
        endRound();
    } else if (phase === 'result') {
        nextRound();
    }
});

// ========== ЧАТ ==========

Chat.OnMessage.Add(message => {
    if (!message.Text || message.Sender === 0) return;

    const msg = message.Text.trim().toLowerCase();
    const id = String(message.Sender);

    const player = Players.GetByRoomId(message.Sender);
    if (!player) return;

    const team = message.TeamId;
    const validTeam =
        team === 'Phantoms' || team === 'Titans';

    if (msg === '/help') {
        show(
            '/quiz — старт | /a ответ | /hint — подсказка' +
            ' | /stats — статистика | /skip — голос за пропуск'
        );
        return;
    }

    if (msg === '/quiz') {
        if (validTeam) startGame();
        return;
    }

    if (msg === '/score') {
        show(scoreboard());
        return;
    }

    if (msg === '/stats') {
        const s = getPlayerStats(id, player.NickName);

        show(
            s.name + ' | Очки: ' + s.points +
            ' | Верно: ' + s.correct +
            ' | Серия: ' + s.streak +
            ' | Рекорд серии: ' + s.bestStreak
        );
        return;
    }

    if (!playing || phase !== 'question' || !validTeam)
        return;

    // Подсказка один раз за раунд

    if (msg === '/hint') {
        if (hintUsed) return;
        hintUsed = true;

        show(
            'ПОДСКАЗКА: ' + current[3] +
            ' | ' + current[1]
                .replace(/[а-яёa-z0-9]/gi, '_') +
            ' | ' + scoreboard()
        );
        return;
    }

    // Голосование за пропуск

    if (msg === '/skip') {
        votes[id] = true;

        const count = Object.keys(votes).length;
        const needed = Math.max(
            1,
            Math.ceil((phantoms.Count + titans.Count) / 2)
        );

        show('Пропуск: ' + count + '/' + needed);

        if (count >= needed) endRound();
        return;
    }

    // Проверка ответа

    if (!msg.startsWith('/a ')) return;
    if (answered[id]) return;

    answered[id] = true;

    const answer = msg.slice(3).trim();
    const s = getPlayerStats(id, player.NickName);

    if (answer !== current[2]) {
        s.streak = 0;
        return;
    }

    s.correct++;
    s.streak++;
    s.bestStreak = Math.max(s.bestStreak, s.streak);

    const bonus = s.streak >= 3 ? 2 : 1;
    const points = multiplier * bonus;

    s.points += points;
    score[team] += points;

    show(
        'ВЕРНО! +' + points +
        ' | Серия: ' + s.streak +
        ' | ' + scoreboard()
    );

    if (score[team] >= TARGET_SCORE) {
        finishGame();
    }
});
