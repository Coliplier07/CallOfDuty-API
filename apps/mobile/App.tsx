import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/$/, "");

type Game = { id: string; slug: string; name: string; release_year: number | null };
type PlayerStats = {
  gameId: string;
  gameSlug: string;
  gameName: string;
  kills: number;
  deaths: number;
  assists: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  score: number;
};
type Player = { id: string; username: string; platform: string | null; stats: PlayerStats[] };
type Match = {
  id: string;
  matchId: string | null;
  gameName: string;
  gameSlug: string;
  map: string | null;
  mode: string | null;
  playedAt: string | null;
  result: "win" | "loss" | "draw" | "unknown" | null;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(Number(value ?? 0));
}

function StatCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      {detail ? <Text style={styles.statDetail}>{detail}</Text> : null}
    </View>
  );
}

export default function App() {
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<string>("");
  const [username, setUsername] = useState("Ghost#1234");
  const [player, setPlayer] = useState<Player | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(false);
  const [gamesLoading, setGamesLoading] = useState(true);
  const [error, setError] = useState("");
  const [apiStatus, setApiStatus] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    let active = true;
    async function loadGames() {
      try {
        const [healthResponse, gamesResponse] = await Promise.all([
          fetch(`${API_URL}/health`),
          fetch(`${API_URL}/api/games`),
        ]);
        if (!healthResponse.ok || !gamesResponse.ok) throw new Error("API is not responding.");
        const loadedGames = (await gamesResponse.json()) as Game[];
        if (!active) return;
        setGames(loadedGames);
        setApiStatus("online");
        if (loadedGames.length > 0) setSelectedGame(loadedGames[0].slug);
      } catch {
        if (active) setApiStatus("offline");
      } finally {
        if (active) setGamesLoading(false);
      }
    }
    void loadGames();
    return () => { active = false; };
  }, []);

  const activeStats = useMemo(
    () => player?.stats.find((stat) => stat.gameSlug === selectedGame) ?? null,
    [player, selectedGame],
  );

  async function searchPlayer() {
    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setError("Enter a Call of Duty username to search.");
      return;
    }
    Keyboard.dismiss();
    setLoading(true);
    setError("");
    setPlayer(null);
    setMatches([]);
    try {
      const playerResponse = await fetch(`${API_URL}/api/players/${encodeURIComponent(cleanUsername)}`);
      const playerPayload = await playerResponse.json();
      if (!playerResponse.ok) throw new Error(playerPayload.error ?? "Player lookup failed.");
      const foundPlayer = playerPayload as Player;
      setPlayer(foundPlayer);

      const game = foundPlayer.stats.some((stat) => stat.gameSlug === selectedGame)
        ? selectedGame
        : foundPlayer.stats[0]?.gameSlug ?? selectedGame;
      if (game) setSelectedGame(game);
      const matchUrl = new URL(`${API_URL}/api/players/${encodeURIComponent(cleanUsername)}/matches`);
      if (game) matchUrl.searchParams.set("game", game);
      const matchResponse = await fetch(matchUrl.toString());
      if (!matchResponse.ok) throw new Error("Player loaded, but match history could not be retrieved.");
      setMatches((await matchResponse.json()) as Match[]);
    } catch (lookupError) {
      setError(lookupError instanceof Error ? lookupError.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const kd = activeStats
    ? (activeStats.deaths > 0 ? (activeStats.kills / activeStats.deaths).toFixed(2) : activeStats.kills.toFixed(2))
    : "—";
  const winRate = activeStats && activeStats.gamesPlayed > 0
    ? `${((activeStats.wins / activeStats.gamesPlayed) * 100).toFixed(1)}%`
    : "—";

  async function changeGame(slug: string) {
    setSelectedGame(slug);
    if (!player) return;
    setLoading(true);
    try {
      const response = await fetch(
        `${API_URL}/api/players/${encodeURIComponent(player.username)}/matches?game=${encodeURIComponent(slug)}`,
      );
      if (!response.ok) throw new Error("Could not load matches for this game.");
      setMatches((await response.json()) as Match[]);
    } catch (gameError) {
      setError(gameError instanceof Error ? gameError.message : "Could not load matches.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>CALL OF DUTY COMPANION</Text>
            <Text style={styles.logo}>COD<Text style={styles.logoAccent}> // </Text>STATS</Text>
          </View>
          <View style={styles.statusPill}>
            <View style={[styles.statusDot, apiStatus === "online" ? styles.online : apiStatus === "offline" ? styles.offline : null]} />
            <Text style={styles.statusText}>{apiStatus === "online" ? "API ONLINE" : apiStatus === "offline" ? "API OFFLINE" : "CONNECTING"}</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.sectionKicker}>PLAYER INTEL</Text>
          <Text style={styles.heroTitle}>Track your game.</Text>
          <Text style={styles.heroCopy}>Look up a player to view their career stats and recent match performance.</Text>
          <View style={styles.searchRow}>
            <TextInput
              value={username}
              onChangeText={setUsername}
              onSubmitEditing={() => void searchPlayer()}
              placeholder="Enter Activision ID"
              placeholderTextColor="#737b87"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.searchInput}
            />
            <Pressable style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]} onPress={() => void searchPlayer()} disabled={loading}>
              <Text style={styles.searchButtonText}>{loading ? "..." : "SEARCH"}</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>Try the sample profile: Ghost#1234</Text>
        </View>

        {games.length > 0 ? (
          <View style={styles.gameSection}>
            <Text style={styles.sectionKicker}>SELECT GAME</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gameList}>
              {games.map((game) => (
                <Pressable key={game.id} onPress={() => void changeGame(game.slug)} style={[styles.gameChip, selectedGame === game.slug && styles.gameChipActive]}>
                  <Text style={[styles.gameChipText, selectedGame === game.slug && styles.gameChipTextActive]}>{game.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
        {apiStatus === "offline" ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>Can't reach the API at {API_URL}. Start the API and set EXPO_PUBLIC_API_URL to your computer's LAN IP when testing on a phone.</Text>
          </View>
        ) : null}
        {gamesLoading ? <ActivityIndicator color="#d7ff3f" style={styles.loader} /> : null}

        {player ? (
          <>
            <View style={styles.profileCard}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{player.username.slice(0, 1).toUpperCase()}</Text></View>
              <View style={styles.profileInfo}>
                <Text style={styles.sectionKicker}>PLAYER PROFILE</Text>
                <Text style={styles.playerName}>{player.username}</Text>
                <Text style={styles.platform}>{(player.platform ?? "PLATFORM UNKNOWN").replace("_", " ").toUpperCase()}</Text>
              </View>
              <View style={styles.profileBadge}><Text style={styles.profileBadgeText}>VERIFIED DATA</Text></View>
            </View>

            {activeStats ? (
              <>
                <View style={styles.sectionHeading}>
                  <Text style={styles.sectionTitle}>PERFORMANCE</Text>
                  <Text style={styles.sectionMeta}>{activeStats.gameName}</Text>
                </View>
                <View style={styles.statsGrid}>
                  <StatCard label="K/D RATIO" value={kd} detail="Kills / deaths" />
                  <StatCard label="WIN RATE" value={winRate} detail={`${formatNumber(activeStats.wins)}W - ${formatNumber(activeStats.losses)}L`} />
                  <StatCard label="KILLS" value={formatNumber(activeStats.kills)} />
                  <StatCard label="DEATHS" value={formatNumber(activeStats.deaths)} />
                  <StatCard label="MATCHES" value={formatNumber(activeStats.gamesPlayed)} />
                  <StatCard label="TOTAL SCORE" value={formatNumber(activeStats.score)} />
                </View>
              </>
            ) : (
              <View style={styles.emptyCard}><Text style={styles.emptyTitle}>No aggregate stats yet</Text><Text style={styles.emptyCopy}>This player exists in the database, but there are no summary stats for the selected game.</Text></View>
            )}

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>MATCH HISTORY</Text>
              <Text style={styles.sectionMeta}>{matches.length} RECENT RECORDS</Text>
            </View>
            {matches.length > 0 ? (
              <FlatList
                data={matches}
                scrollEnabled={false}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <View style={styles.matchCard}>
                    <View style={styles.matchTop}>
                      <View>
                        <Text style={styles.matchMap}>{item.map ?? "Unknown map"}</Text>
                        <Text style={styles.matchMode}>{item.mode ?? item.gameName}</Text>
                      </View>
                      <Text style={[styles.result, item.result === "win" ? styles.win : item.result === "loss" ? styles.loss : styles.neutral]}>{(item.result ?? "RECORDED").toUpperCase()}</Text>
                    </View>
                    <View style={styles.matchStats}>
                      <Text style={styles.matchStat}><Text style={styles.matchStatStrong}>{item.kills}</Text> K</Text>
                      <Text style={styles.matchStat}><Text style={styles.matchStatStrong}>{item.deaths}</Text> D</Text>
                      <Text style={styles.matchStat}><Text style={styles.matchStatStrong}>{item.assists}</Text> A</Text>
                      <Text style={styles.matchScore}>SCORE {formatNumber(item.score)}</Text>
                    </View>
                    <Text style={styles.matchDate}>{item.playedAt ? new Date(item.playedAt).toLocaleString() : item.matchId ?? "Match date unavailable"}</Text>
                  </View>
                )}
              />
            ) : (
              <View style={styles.emptyCard}><Text style={styles.emptyTitle}>No matches found</Text><Text style={styles.emptyCopy}>There are no match participation records for this player and game yet.</Text></View>
            )}
          </>
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyGlyph}>◎</Text>
            <Text style={styles.emptyTitle}>YOUR NEXT MATCH STARTS HERE</Text>
            <Text style={styles.emptyCopy}>Search a player to load their stats from your COD Stats database.</Text>
          </View>
        )}
        <Text style={styles.footer}>COD STATS • DATA FROM YOUR CONNECTED DATABASE</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#090d12" },
  container: { padding: 20, paddingBottom: 42, maxWidth: 760, width: "100%", alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28, paddingTop: 12 },
  eyebrow: { color: "#8c96a3", fontSize: 10, letterSpacing: 2.2, fontWeight: "800" },
  logo: { color: "#f3f5f7", fontSize: 25, fontWeight: "900", letterSpacing: 1.2, marginTop: 3 },
  logoAccent: { color: "#d7ff3f" },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 7, borderWidth: 1, borderColor: "#26313b", backgroundColor: "#111820", borderRadius: 20, paddingHorizontal: 11, paddingVertical: 8 },
  statusDot: { width: 7, height: 7, borderRadius: 8, backgroundColor: "#e6b94e" },
  online: { backgroundColor: "#a8dc35" },
  offline: { backgroundColor: "#ff6565" },
  statusText: { color: "#aab3bd", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  hero: { backgroundColor: "#151d25", borderWidth: 1, borderColor: "#293640", borderRadius: 18, padding: 20, marginBottom: 25 },
  sectionKicker: { color: "#d7ff3f", fontSize: 10, fontWeight: "900", letterSpacing: 2 },
  heroTitle: { color: "#f4f6f8", fontSize: 29, fontWeight: "900", marginTop: 9 },
  heroCopy: { color: "#9aa5b1", fontSize: 13, lineHeight: 20, marginTop: 6, marginBottom: 18 },
  searchRow: { flexDirection: "row", gap: 8 },
  searchInput: { flex: 1, minWidth: 0, backgroundColor: "#090e13", borderWidth: 1, borderColor: "#34414d", borderRadius: 10, paddingHorizontal: 13, paddingVertical: 13, color: "#f4f6f8", fontSize: 14 },
  searchButton: { backgroundColor: "#d7ff3f", borderRadius: 10, paddingHorizontal: 17, justifyContent: "center", alignItems: "center" },
  pressed: { opacity: 0.75 },
  searchButtonText: { color: "#11170a", fontWeight: "900", fontSize: 11, letterSpacing: 1 },
  hint: { color: "#6f7b87", fontSize: 10, marginTop: 10 },
  gameSection: { marginBottom: 23 },
  gameList: { gap: 8, paddingTop: 11 },
  gameChip: { borderWidth: 1, borderColor: "#2c3945", borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9, backgroundColor: "#111820" },
  gameChipActive: { borderColor: "#d7ff3f", backgroundColor: "#202a16" },
  gameChipText: { color: "#9aa5b1", fontSize: 11, fontWeight: "700" },
  gameChipTextActive: { color: "#e4ff8d" },
  errorBox: { backgroundColor: "#321b20", borderWidth: 1, borderColor: "#6b3039", padding: 13, borderRadius: 10, marginBottom: 15 },
  errorText: { color: "#ffb8bd", fontSize: 12, lineHeight: 18 },
  loader: { marginVertical: 20 },
  profileCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#151d25", borderWidth: 1, borderColor: "#293640", borderRadius: 15, padding: 15, marginBottom: 25 },
  avatar: { width: 48, height: 48, borderRadius: 13, backgroundColor: "#d7ff3f", alignItems: "center", justifyContent: "center", marginRight: 13 },
  avatarText: { color: "#10160a", fontSize: 22, fontWeight: "900" },
  profileInfo: { flex: 1 },
  playerName: { color: "#f4f6f8", fontSize: 19, fontWeight: "900", marginTop: 4 },
  platform: { color: "#8995a1", fontSize: 10, letterSpacing: 1.2, marginTop: 3, fontWeight: "800" },
  profileBadge: { borderWidth: 1, borderColor: "#47572b", backgroundColor: "#202a16", borderRadius: 5, paddingHorizontal: 7, paddingVertical: 5 },
  profileBadgeText: { color: "#d7ff3f", fontSize: 8, fontWeight: "900", letterSpacing: 0.7 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, marginTop: 4 },
  sectionTitle: { color: "#f0f3f5", fontSize: 13, fontWeight: "900", letterSpacing: 1.5 },
  sectionMeta: { color: "#77838f", fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginBottom: 27 },
  statCard: { width: "31.8%", minWidth: 95, flexGrow: 1, backgroundColor: "#151d25", borderWidth: 1, borderColor: "#293640", borderRadius: 12, padding: 13 },
  statLabel: { color: "#8c98a4", fontSize: 9, fontWeight: "900", letterSpacing: 1 },
  statValue: { color: "#f4f6f8", fontSize: 22, fontWeight: "900", marginTop: 7 },
  statDetail: { color: "#74808c", fontSize: 9, marginTop: 4 },
  matchCard: { backgroundColor: "#151d25", borderWidth: 1, borderColor: "#293640", borderRadius: 12, padding: 14, marginBottom: 9 },
  matchTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  matchMap: { color: "#f0f3f5", fontSize: 15, fontWeight: "900" },
  matchMode: { color: "#85919d", fontSize: 11, marginTop: 4 },
  result: { fontSize: 9, fontWeight: "900", letterSpacing: 1, borderRadius: 5, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 5 },
  win: { color: "#d7ff3f", backgroundColor: "#26331a" },
  loss: { color: "#ff9292", backgroundColor: "#3a2025" },
  neutral: { color: "#aeb8c2", backgroundColor: "#29343e" },
  matchStats: { flexDirection: "row", alignItems: "center", gap: 17, marginTop: 15 },
  matchStat: { color: "#84909c", fontSize: 10 },
  matchStatStrong: { color: "#f0f3f5", fontWeight: "900", fontSize: 13 },
  matchScore: { color: "#aab4bd", fontSize: 9, fontWeight: "800", marginLeft: "auto" },
  matchDate: { color: "#697581", fontSize: 9, marginTop: 12 },
  emptyState: { alignItems: "center", paddingVertical: 43, paddingHorizontal: 20, borderWidth: 1, borderStyle: "dashed", borderColor: "#2b3742", borderRadius: 15, marginTop: 8 },
  emptyGlyph: { color: "#d7ff3f", fontSize: 36, marginBottom: 12 },
  emptyTitle: { color: "#e8edf0", fontSize: 12, fontWeight: "900", letterSpacing: 1, textAlign: "center" },
  emptyCopy: { color: "#83909c", fontSize: 11, lineHeight: 18, textAlign: "center", marginTop: 8, maxWidth: 290 },
  footer: { color: "#4e5a65", fontSize: 8, textAlign: "center", letterSpacing: 1.2, marginTop: 30 },
});
