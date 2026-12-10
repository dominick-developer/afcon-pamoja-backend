// ============================================================
// Sprint 3 — Football Demo Seed
// IMPORTANT: This is DEMO data for Sprint 3 acceptance testing.
// Per Section 42 rule 12, we do NOT fabricate match results.
// All matches are SCHEDULED with no scores.
// Real tournament data requires CAF authorization (Section A).
// ============================================================
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🏟️  Seeding football demo data...');

  // 1. Tournament
  const tournament = await prisma.tournament.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'AFCON PAMOJA 2027 (Demo)',
      season: '2027',
      status: 'SCHEDULED',
      startDate: new Date('2027-06-01'),
      endDate: new Date('2027-07-15'),
    },
  });

  // 2. Host countries (per Section 33)
  const tz = await prisma.country.findUnique({ where: { isoCode: 'TZ' } });
  const ke = await prisma.country.findUnique({ where: { isoCode: 'KE' } });
  const ug = await prisma.country.findUnique({ where: { isoCode: 'UG' } });

  for (const c of [tz, ke, ug]) {
    if (!c) continue;
    await prisma.tournamentCountry.upsert({
      where: { tournamentId_countryId: { tournamentId: tournament.id, countryId: c.id } },
      update: {},
      create: { tournamentId: tournament.id, countryId: c.id, role: 'host' },
    });
  }

  // 3. Stage: Group Stage
  const groupStage = await prisma.tournamentStage.upsert({
    where: { tournamentId_stageOrder: { tournamentId: tournament.id, stageOrder: 1 } },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000101',
      tournamentId: tournament.id,
      name: 'Group Stage',
      stageOrder: 1,
      startDate: new Date('2027-06-01'),
      endDate: new Date('2027-06-20'),
    },
  });

  // 4. Teams — real national teams (placeholder for demo)
  const teamsData = [
    { code: 'TAN', name: 'Tanzania',        countryId: tz?.id, group: 'A' },
    { code: 'KEN', name: 'Kenya',           countryId: ke?.id, group: 'A' },
    { code: 'UGA', name: 'Uganda',          countryId: ug?.id, group: 'A' },
    { code: 'SEN', name: 'Senegal',         countryId: null,   group: 'A' },
    { code: 'MAR', name: 'Morocco',         countryId: null,   group: 'B' },
    { code: 'NGA', name: 'Nigeria',         countryId: null,   group: 'B' },
    { code: 'EGY', name: 'Egypt',           countryId: null,   group: 'B' },
    { code: 'CIV', name: "Côte d'Ivoire",   countryId: null,   group: 'B' },
  ];

  const teams: Record<string, any> = {};
  for (const t of teamsData) {
    const team = await prisma.team.upsert({
      where: { code: t.code },
      update: {},
      create: {
        code: t.code,
        name: t.name,
        countryId: t.countryId,
      },
    });
    teams[t.code] = team;

    await prisma.tournamentTeam.upsert({
      where: { tournamentId_teamId: { tournamentId: tournament.id, teamId: team.id } },
      update: {},
      create: { tournamentId: tournament.id, teamId: team.id, groupName: t.group },
    });

    await prisma.standing.upsert({
      where: { tournamentId_teamId: { tournamentId: tournament.id, teamId: team.id } },
      update: {},
      create: {
        tournamentId: tournament.id,
        teamId: team.id,
        groupName: t.group,
        played: 0, won: 0, drawn: 0, lost: 0,
        goalsFor: 0, goalsAgainst: 0, points: 0,
      },
    });
  }

  // 5. Venues (real stadiums, capacities from public records)
  type VenueSeed = { name: string; countryId: string; city: string; capacity: number };
  const venuesData: VenueSeed[] = [];
  if (tz?.id) venuesData.push({ name: 'Benjamin Mkapa Stadium', countryId: tz.id, city: 'Dar es Salaam', capacity: 60000 });
  if (ke?.id) venuesData.push({ name: 'Kasarani Stadium', countryId: ke.id, city: 'Nairobi', capacity: 60000 });
  if (ug?.id) venuesData.push({ name: 'Mandela National Stadium', countryId: ug.id, city: 'Kampala', capacity: 45000 });

  const venues: Record<string, any> = {};
  for (const v of venuesData) {
    const existing = await prisma.venue.findFirst({ where: { name: v.name } });
    const venue = existing ?? (await prisma.venue.create({ data: v }));
    venues[v.name] = venue;
  }

  // 6. Matches — FUTURE only, no scores (per Section 42 rule 12)
  // Times are ISO; all in the future
  const matchesData = [
    {
      home: teams['TAN'].id, away: teams['KEN'].id,
      venue: venues['Benjamin Mkapa Stadium']?.id,
      kickoff: new Date('2027-06-05T16:00:00Z'),
      group: 'Group A - Matchday 1',
    },
    {
      home: teams['UGA'].id, away: teams['SEN'].id,
      venue: venues['Mandela National Stadium']?.id,
      kickoff: new Date('2027-06-05T19:00:00Z'),
      group: 'Group A - Matchday 1',
    },
    {
      home: teams['MAR'].id, away: teams['NGA'].id,
      venue: venues['Kasarani Stadium']?.id,
      kickoff: new Date('2027-06-06T16:00:00Z'),
      group: 'Group B - Matchday 1',
    },
    {
      home: teams['EGY'].id, away: teams['CIV'].id,
      venue: venues['Benjamin Mkapa Stadium']?.id,
      kickoff: new Date('2027-06-06T19:00:00Z'),
      group: 'Group B - Matchday 1',
    },
  ];

  for (const m of matchesData) {
    const existing = await prisma.match.findFirst({
      where: { homeTeamId: m.home, awayTeamId: m.away, kickoffAt: m.kickoff },
    });
    if (!existing) {
      await prisma.match.create({
        data: {
          tournamentId: tournament.id,
          stageId: groupStage.id,
          homeTeamId: m.home,
          awayTeamId: m.away,
          venueId: m.venue,
          kickoffAt: m.kickoff,
          status: 'SCHEDULED',
          round: m.group,
        },
      });
    }
  }

  console.log('  ✅ Tournament, teams, venues, fixtures');
  console.log('  ℹ️  All matches are SCHEDULED — no fabricated scores.');
  console.log('🎉 Football seed complete!');
}

main()
  .catch((e) => { console.error('❌', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
