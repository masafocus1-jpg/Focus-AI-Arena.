import { Color } from 'pixel_combats/basic';
import { Teams, Spawns, Ui } from 'pixel_combats/room';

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

Ui.GetContext().Hint.Value = 'Focus AI Arena — тест режима';
