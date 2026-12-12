import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const TEAMS = [
  { name: 'Taifa Stars', code: 'TAN', countryIso: 'TZ' },
  { name: 'Simba SC', code: 'SIM', countryIso: 'TZ' },
  { name: 'Young Africans', code: 'YAN', countryIso: 'TZ' },
  { name: 'Harambee Stars', code: 'KEN', countryIso: 'KE' },
  { name: 'Gor Mahia', code: 'GOR', countryIso: 'KE' },
  { name: 'AFC Leopards', code: 'AFC', countryIso: 'KE' },
  { name: 'Uganda Cranes', code: 'UGA', countryIso: 'UG' },
  { name: 'Vipers SC', code: 'VIP', countryIso: 'UG' },
  { name: 'KCCA FC', code: 'KCC', countryIso: 'UG' },
  { name: 'Zanzibar Heroes', code: 'ZAN', countryIso: 'TZ' },
  { name: 'Coastal Union', code: 'COA', countryIso: 'TZ' },
  { name: 'Bandari FC', code: 'BAN', countryIso: 'KE' },
];

const FIRST_NAMES = ['Juma', 'Ali', 'Hassan', 'Mohamed', 'Yusuf', 'Ibrahim', 'Rashid', 'Salim', 'Omar', 'Khalid', 'Peter', 'John', 'David', 'Samuel', 'Daniel', 'Michael', 'James', 'Joseph', 'Patrick', 'Brian', 'Emmanuel', 'Francis', 'Victor', 'Dennis', 'Kevin'];
const LAST_NAMES = ['Mwinyi', 'Msuya', 'Kikwete', 'Magufuli', 'Nyerere', 'Kenyatta', 'Odinga', 'Museveni', 'Ssemakula', 'Okello', 'Ochieng', 'Kamau', 'Njoroge', 'Mutua', 'Mwangi', 'Otieno', 'Akello', 'Babirye', 'Nakato', 'Mukasa', 'Ssentongo', 'Wasswa', 'Kiprotich'];

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

export async function seedFootball() {
  console.log('⚽ Seeding football (teams, players, tournament, fixtures)...');

  const countries = await prisma.country.findMany();
  const countryMap = new Map(countries.map((c) => [c.isoCode, c.id]));

  // 1. Teams
  const teamRecords: { id: string; name: string; code: string | null }[] = [];
  for (const t of TEAMS) {
    const existing = await prisma.team.findUnique({ where: { code: t.code } });
    const record =
      existing ??
      (await prisma.team.create({
        data: {
          name: t.name,
          code: t.code,
          countryId: countryMap.get(t.countryIso) ?? null,
          logoUrl: `https://picsum.photos/seed/${t.code}/200/200`,
        },
      }));
    teamRecords.push(record);
  }
  console.log(`  ✅ ${teamRecords.length} teams`);

  // 2. Players (15 per team = 180)
  let playerCount = 0;
  for (let ti = 0; ti < teamRecords.length; ti++) {
    const team = teamRecords[ti];
    for (let pi = 0; pi < 15; pi++) {
      const name = `${pick(FIRST_NAMES, pi + ti)} ${pick(LAST_NAMES, pi * 3 + ti)}`;
      const existing = await prisma.player.findFirst({
        where: { teamId: team.id, jerseyNumber: pi + 1 },
      });
      if (!existing) {
        await prisma.player.create({
          data: {
            teamId: team.id,
            name,
            position: pi === 0 ? 'GK' : pi < 5 ? 'DF' : pi < 10 ? 'MF' : 'FW',
            jerseyNumber: pi + 1,
            photoUrl: `https://picsum.photos/seed/player${ti}${pi}/200/200`,
            dateOfBirth: randomDate(new Date('1990-01-01'), new Date('2004-12-31')),
          },
        });
        playerCount++;
      }
    }
  }
  console.log(`  ✅ ${playerCount} players`);

  // 3. Tournament
  const tournament =
    (await prisma.tournament.findFirst({ where: { name: 'AFCON PAMOJA 2027' } })) ??
    (await prisma.tournament.create({
      data: {
        name: 'AFCON PAMOJA 2027',
        season: '2027',
        status: 'SCHEDULED',
        startDate: new Date('2027-06-01'),
        endDate: new Date('2027-07-15'),
      },
    }));
  console.log(`  ✅ Tournament: ${tournament.name}`);

  // 4. Tournament countries
  for (const iso of ['TZ', 'KE', 'UG']) {
    const cid = countryMap.get(iso);
    if (!cid) continue;
    await prisma.tournamentCountry.upsert({
      where: { tournamentId_countryId: { tournamentId: tournament.id, countryId: cid } },
      update: {},
      create: { tournamentId: tournament.id, countryId: cid, role: 'host' },
    });
  }

  // 5. Stages
  const stages = ['Group Stage', 'Quarter-finals', 'Semi-finals', 'Final'];
  const stageRecords: { id: string }[] = [];
  const baseDate = new Date('2027-06-10T00:00:00Z');
  for (let i = 0; i < stages.length; i++) {
    // Kila stage inachukua siku 7
    const start = new Date(baseDate);
    start.setUTCDate(start.getUTCDate() + i * 7);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);

    const existing = await prisma.tournamentStage.findFirst({
      where: { tournamentId: tournament.id, stageOrder: i },
    });
    const record =
      existing ??
      (await prisma.tournamentStage.create({
        data: {
          tournamentId: tournament.id,
          name: stages[i],
          stageOrder: i,
          startDate: start,
          endDate: end,
        },
      }));
    stageRecords.push(record);
  }
  // 6. Tournament teams (assign groups)
  for (let i = 0; i < teamRecords.length; i++) {
    const t = teamRecords[i];
    const group = i < 4 ? 'A' : i < 8 ? 'B' : 'C';
    await prisma.tournamentTeam.upsert({
      where: { tournamentId_teamId: { tournamentId: tournament.id, teamId: t.id } },
      update: { groupName: group },
      create: { tournamentId: tournament.id, teamId: t.id, groupName: group },
    });
  }

  // 7. Fixtures (SCHEDULED, no live scores)
  let matchCount = 0;
  for (let i = 0; i < teamRecords.length; i++) {
    for (let j = i + 1; j < teamRecords.length; j++) {
      const home = teamRecords[i];
      const away = teamRecords[j];
      const kickoff = randomDate(new Date('2027-06-10'), new Date('2027-07-10'));
      const existing = await prisma.match.findFirst({
        where: {
          tournamentId: tournament.id,
          homeTeamId: home.id,
          awayTeamId: away.id,
        },
      });
      if (!existing) {
        await prisma.match.create({
          data: {
            tournamentId: tournament.id,
            stageId: stageRecords[0].id,
            homeTeamId: home.id,
            awayTeamId: away.id,
            kickoffAt: kickoff,
            status: 'SCHEDULED',
            round: 'Group Stage',
          },
        });
        matchCount++;
      }
    }
  }
  console.log(`  ✅ ${matchCount} fixtures (SCHEDULED)`);

  // 8. Standings (0-0-0-0-0)
  let standingCount = 0;
  for (let i = 0; i < teamRecords.length; i++) {
    const t = teamRecords[i];
    const group = i < 4 ? 'A' : i < 8 ? 'B' : 'C';
    const existing = await prisma.standing.findUnique({
      where: { tournamentId_teamId: { tournamentId: tournament.id, teamId: t.id } },
    });
    if (!existing) {
      await prisma.standing.create({
        data: {
          tournamentId: tournament.id,
          teamId: t.id,
          groupName: group,
        },
      });
      standingCount++;
    }
  }
  console.log(`  ✅ ${standingCount} standings (0-0-0-0-0)`);
}