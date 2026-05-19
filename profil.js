import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('classement')
  .setDescription('Affiche le classement global');

export async function execute(interaction, supabase) {
  const { data: leaderboard, error } = await supabase
    .from('player_stats')
    .select(`
      *,
      player:players(discord_username, platform)
    `)
    .order('wins', { ascending: false })
    .limit(15);

  if (error || !leaderboard || leaderboard.length === 0) {
    return interaction.reply({
      content: 'Pas encore de classement disponible.',
      ephemeral: true,
    });
  }

  const embed = new EmbedBuilder()
    .setColor(0x00ff88)
    .setTitle('🏆 Classement FC26')
    .setDescription('Les meilleurs joueurs:')
    .setTimestamp();

  const rankings = leaderboard.map((stats, index) => {
    const position = index + 1;
    const medal = position === 1 ? '🥇' : position === 2 ? '🥈' : position === 3 ? '🥉' : `${position}.`;
    const winRate = stats.total_matches > 0
      ? ((stats.wins / stats.total_matches) * 100).toFixed(0)
      : 0;
    const goalDiff = stats.goals_scored - stats.goals_conceded;
    const diffSign = goalDiff > 0 ? '+' : '';

    return `${medal} **${stats.player?.discord_username || 'Inconnu'}**\n` +
      `┗ ${stats.wins}V/${stats.losses}D (${winRate}%) | Buts: ${diffSign}${goalDiff}`;
  });

  embed.addFields({
    name: 'Top 15',
    value: rankings.join('\n\n'),
  });

  return interaction.reply({ embeds: [embed] });
}
