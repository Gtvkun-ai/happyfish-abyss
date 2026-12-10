# HappyFish Abyss · Living Society (20261210eco2)

Base: happyfish-abyss(20261210-082459).zip. Full ZIP runs from game.html; change-only ZIP must be extracted over the exact base. Back up existing localStorage / survival save first. No new art, packages or server migration. Offline core remains file:// compatible; the existing online service still requires its normal network connection.

## Whole-tank ecology
- Four rivalry clusters (11 species), using actual species IDs: cave ambushers, surface rulers, reef rivals, cephalopods. Warning → confrontation → combat requires visible proximity and sustained contact. Physical geometry matters. Exclusive compatible cave ownership uses existing ownerUid/site.ownerUid; a challenger with no available home can contest a nearby rival's cave. Typical loser surrenders around 30% HP, retreats and cannot immediately re-engage; extreme stress and Độc Tôn allow lethal fights. Ordinary hunger and existing natural predation still matter. Existing Utility AI executes movement, attack, collision and damage.
- One Apex, calculated from size, attack, max HP, level and capped combat record. Challenger threshold 85%, or 65% for Độc Tôn; actual fights determine succession. Vacancy after death/sale lasts one simulated day (72s sandbox / 360s survival with Tides). Challenge cooldown 65 simulated seconds. Local power uses nine spatial regions and incumbent hysteresis; no new global leaderboard economy bonuses.
- Stress smoothed every two simulated seconds from local crowding, load, visible rivals, lack of usable cave, water pollution, oxygen and alarms. High stress suppresses breeding; noncombat fish can seek refuge and suffer conditional disease; fighters become more aggressive. Local corpse pollution uses a 32-cell field (bounded to +18 NH3), decreasing as existing scavenging removes corpse mass. No extra maintenance button.
- Warden intercepts actual nearby threats to small fish or eggs; prey can seek nearby protection. Doctor treatment creates personal trust, lowers stress; patients near doctors have sanctuary, and trusted warriors can retaliate against attackers. Ordinary ecology aggression is paused during major dangers/raid/Siren; blood moon and arena duels retain their existing overrides.
- Sparse signed personal relationship memory (max 8 per fish), proximity familiarity, attacks, doctor care and protection. Trust can suppress ordinary non-starvation attacks between specific individuals. Up to 80 contest records, existing journal limits of 140 global / 14 individual records. Fish retain combat victories, reigns and protection count. Old saves initialize absent fields automatically; trade/revival retain genes and counters, not old local relationships or titles.

## Instinct genes
At most two compatible inherited instincts, separate from old stat/color mutations. Parent-carried eligible instincts each have 48% inheritance chance; newly hatched fish have a baseline 6.5% chance of a new eligible instinct, scaled by existing seasonal mutation factor. Thuần Tính and Độc Tôn are mutually exclusive. Eligibility depends on species traits.
- Thuần Tính: suppresses rival fights and most fed aggression, not universal starvation immunity.
- Độc Tôn: aggression and lethal contest potential; lowers challenge threshold.
- Quen Bầy: increased sociability, crowding tolerance, group following.
- Ưa Khoảng Thoáng: removes cave ownership/ambush dependence; sonar sensory trait retained.
- Đảo Nhịp: reverses biological rest/activity tendency and selected time-sensitive utilities; physical weather/light remain real.
- Dạ Dày Tạp: accepts pellets/plants and suppresses fed hunting.
- Kẻ Bảo Hộ: adds warden role to eligible combat fish.

Inspector, AbyssDex species and individual pages, journal and sidebar show status. The old Vua Bể (two kills) UI is distinguished from the single Apex. Each instinct adds 12–35% to estimated value (sum for two), in local sell price and online market fair-value estimate; player-set online listing prices are not overwritten. No claim of server-authoritative anti-cheat or live marketplace validation.

## Verification / limitations
- `node tests/dynamics_smoke.cjs`: controlled cave rivalry stages, surrender and ownership transfer, protection offer, doctor trust and sanctuary, gene inheritance, premium, save/reload, vacancy/succession, local pollution recovery, mixed 50-species simulation, map transitions. The fixture directly invokes damage to verify transfer; it does not prove every contest will naturally progress in normal play.
- All 13 pre-existing smoke tests pass; the new test loads the dynamics module. Node syntax checks for modified JS. No graphical browser/WebGL playtest, mobile UI inspection, actual Supabase transaction or multi-generation balance soak has been performed. Values are initial tuning knobs, not final balance.
