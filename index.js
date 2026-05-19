import { SlashCommandBuilder, EmbedBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('stats')
  .setDescription('Affiche les statistiques d\'un joueur');

export async function execute(interaction, supabase) {
  const targetUser = interaction.options.getUser('joueur') || interaction.user;

  const { data: player } = await supabase
    .from('players')
    .select(`
      *,
      stats:player_stats(*)
    `)
    .eq('discord_id', targetUser.id)
    .single();

  if (!player) {
    return interaction.reply({
      content: targetUser.id === interaction.user.id
        ? 'Vous n\'avez pas encore de profil. Inscrivez-vous a un tournoi avec `/inscrire`.'
        : 'Ce joueur n\'a pas encore de profil.',
      ephemeral: true,
    });
  }

  const stats = player.stats?.[0] || {
    wins: 0,
    losses: 0,
    total_matches: 0,
    goals_scored: 0,
    goals_conceded: 0,
    tournaments_played: 0,
    tournaments_won: 0,
  };

  const winRate = stats.total_matches > 0
    ? ((stats.wins / stats.total_matches) * 100).toFixed(1)
    : 0;
  const goalDiff = stats.goals_scored - stats.goals_conceded;

  const embed = new EmbedBuilder()
    .setColor(0x00ff88)
    .setTitle(`📊 Statistiques de ${player.discord_username}`)
    .setThumbnail(targetUser.displayAvatarURL())
    .addFields(
      { name: 'Plateforme', value: player.platform?.toUpperCase() || 'Non defini', inline: true },
      { name: 'EA ID', value: player.ea_id || 'Non defini', inline: true },
      { name: '\u200B', value: '\u200B', inline: true },
      { name: 'Victoires', value: `${stats.wins}`, inline: true },
      { name: 'Defaites', value: `${stats.losses}`, inline: true },
      { name: 'Win Rate', value: `${winRate}%`, inline: true },
      { name: 'Buts marques', value: `${stats.goals_scored}`, inline: true },
      { name: 'Buts encaisses', value: `${stats.goals_conceded}`, inline: true },
      { name: 'Diff. buts', value: `${goalDiff > 0 ? '+' : ''}${goalDiff}`, inline: true },
      { name: 'Tournois joues', value: `${stats.tournaments_played}`, inline: true },
      { name: 'Tournois gagnes', value: `${stats.tournaments_won}`, inline: true },
    )
    .setTimestamp();

  return interaction.reply({ embeds: [embed] });
}
