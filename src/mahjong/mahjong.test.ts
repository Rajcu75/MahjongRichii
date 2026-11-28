import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  codeToKind,
  getNextDoraTile,
  parseTileNotation,
  TILE_CATALOG,
} from './tileAssets';
import {
  calculateShanten,
  calculateUkeire,
  findTenpaiWaits,
} from './shanten';
import { evaluateHand, YAKU_CATALOG } from './yaku';
import { chooseAiDiscard, evaluateTileDanger } from './ai';
import { createMatch, discardTile, stepAiTurn } from './engine';
import { FramePacingScheduler, SettingsViewModel } from './viewModel';
import { Meld, Tile, WinContext } from './types';

function baseWinCtx(winCode: string, overrides: Partial<WinContext> = {}): WinContext {
  return {
    winningTileKind: codeToKind(winCode),
    isTsumo: false,
    seatWind: 'E',
    roundWind: 'E',
    isRiichi: false,
    isDoubleRiichi: false,
    isIppatsu: false,
    isRinshan: false,
    isChankan: false,
    isHaitei: false,
    isHoutei: false,
    isTenhou: false,
    isChiihou: false,
    doraIndicators: [],
    uraDoraIndicators: [],
    akaDoraCount: 0,
    ...overrides,
  };
}

function makeMeld(type: Meld['type'], code: string, isOpen: boolean): Meld {
  const k = codeToKind(code);
  const count = type.includes('kan') ? 4 : 3;
  const tiles: Tile[] = Array.from({ length: count }, (_, idx) => ({
    id: `m-${code}-${idx}`,
    kind: k,
  }));
  return { type, tiles, isOpen };
}

test('Dora indicator cycling wraps correctly for suits, winds, and dragons', () => {
  assert.equal(getNextDoraTile(codeToKind('9m')), codeToKind('1m'));
  assert.equal(getNextDoraTile(codeToKind('5p')), codeToKind('6p'));
  assert.equal(getNextDoraTile(codeToKind('N')), codeToKind('E'));
  assert.equal(getNextDoraTile(codeToKind('C')), codeToKind('P'));
  assert.equal(getNextDoraTile(codeToKind('P')), codeToKind('F'));
});

test('Shanten calculator detects winning (-1), tenpai (0), Chiitoitsu, and Kokushi', () => {
  // Standard tenpai: 123m 456p 789s 23m 55p -> waits on 1m, 4m
  const tenpaiHand = parseTileNotation('123m456p789s23m55p');
  assert.equal(calculateShanten(tenpaiHand, 0), 0);
  const waits = findTenpaiWaits(tenpaiHand, 0);
  assert.deepEqual(waits, [codeToKind('1m'), codeToKind('4m')]);

  // Complete hand (-1)
  const completeHand = parseTileNotation('123m456p789s234m55p');
  assert.equal(calculateShanten(completeHand, 0), -1);

  // Chiitoitsu tenpai (6 pairs + 1 single)
  const chiiTenpai = parseTileNotation('11m33m55p77p22s88sE');
  assert.equal(calculateShanten(chiiTenpai, 0), 0);
  assert.deepEqual(findTenpaiWaits(chiiTenpai, 0), [codeToKind('E')]);

  // Kokushi 13-wait tenpai
  const koku13 = parseTileNotation('19m19p19sESWNPFC');
  assert.equal(calculateShanten(koku13, 0), 0);
  assert.equal(findTenpaiWaits(koku13, 0).length, 13);

  // Ukeire returns positive live acceptance count
  const uke = calculateUkeire(tenpaiHand, 0);
  assert.equal(uke.shanten, 0);
  assert.equal(uke.remainingCount, 7); // 3 left of 1m + 4 left of 4m
});

test('Rejects complete shape that has zero Yaku', () => {
  // Open hand with 123m 789p 456s 234m 55p (no tanyao, no pinfu because open, no yakuhai)
  const closed = parseTileNotation('789p456s234m55p');
  const openChi: Meld = {
    type: 'chi',
    isOpen: true,
    tiles: [
      { id: 'c1', kind: codeToKind('1m') },
      { id: 'c2', kind: codeToKind('2m') },
      { id: 'c3', kind: codeToKind('3m') },
    ],
  };
  const ev = evaluateHand(closed, [openChi], baseWinCtx('4m', { isTsumo: false }));
  assert.equal(ev.isWinning, false);
});

test('Evaluates standard 1-Han through 6-Han Yaku accurately', () => {
  // Pinfu + Tanyao + Iipeikou + Menzen Tsumo (4 Han 20 Fu)
  const hand1 = parseTileNotation('223344m456p567s33p');
  const ev1 = evaluateHand(hand1, [], baseWinCtx('4m', { isTsumo: true }));
  assert.equal(ev1.isWinning, true);
  const ids1 = ev1.yaku.map((y) => y.id);
  assert.ok(ids1.includes('pinfu'));
  assert.ok(ids1.includes('tanyao'));
  assert.ok(ids1.includes('iipeikou'));
  assert.ok(ids1.includes('menzen_tsumo'));
  assert.equal(ev1.fu, 20);

  // Sanshoku Doujun + Ittsuu? Let's test Sanshoku Doujun directly
  const sanshoku = parseTileNotation('345m345p345s789m22p');
  const evSan = evaluateHand(sanshoku, [], baseWinCtx('5s'));
  assert.ok(evSan.yaku.some((y) => y.id === 'sanshoku_doujun'));

  // Pure Straight (Ittsuu) + Half Flush (Honitsu) + Double East Wind
  const ittsuuHonitsu = parseTileNotation('123456789mEEECC');
  const evIH = evaluateHand(ittsuuHonitsu, [], baseWinCtx('9m'));
  const ihIds = evIH.yaku.map((y) => y.id);
  assert.ok(ihIds.includes('ittsuu'));
  assert.ok(ihIds.includes('honitsu'));
  assert.ok(ihIds.includes('yakuhai_seat'));
  assert.ok(ihIds.includes('yakuhai_round'));

  // Full Flush (Chinitsu 6) + Ryanpeikou (3) + Tanyao (1) + Pinfu (1 via 345x2 678x2 22) = 11 Han Sanbaiman
  const chinRyan = parseTileNotation('223344667788m55m');
  const evCR = evaluateHand(chinRyan, [], baseWinCtx('5m'));
  const crIds = evCR.yaku.map((y) => y.id);
  assert.ok(crIds.includes('chinitsu'));
  assert.ok(crIds.includes('ryanpeikou'));
  assert.ok(crIds.includes('tanyao'));
  assert.ok(crIds.includes('pinfu'));
  assert.equal(evCR.limitLabel, 'Sanbaiman');

  // Junchan
  const junchan = parseTileNotation('123m789m123p789s11s');
  const evJun = evaluateHand(junchan, [], baseWinCtx('1s'));
  assert.ok(evJun.yaku.some((y) => y.id === 'junchan'));

  // Chanta
  const chanta = parseTileNotation('123m789m123p789sEE');
  const evCha = evaluateHand(chanta, [], baseWinCtx('9s'));
  assert.ok(evCha.yaku.some((y) => y.id === 'chanta'));

  // Chiitoitsu + Honroutou
  const chiiHon = parseTileNotation('11m99m11p99p11sEECC');
  const evChii = evaluateHand(chiiHon, [], baseWinCtx('C'));
  assert.ok(evChii.yaku.some((y) => y.id === 'chiitoitsu'));
  assert.ok(evChii.yaku.some((y) => y.id === 'honroutou'));
  assert.equal(evChii.fu, 25);

  // Sanshoku Doukou + Toitoi + Sanankou (with one open Pon so it stays standard Yaku instead of Suuankou Yakuman)
  const tripHand = parseTileNotation('666m666p666s99s');
  const evTrip = evaluateHand(tripHand, [makeMeld('pon', '2m', true)], baseWinCtx('9s', { isTsumo: false }));
  const tripIds = evTrip.yaku.map((y) => y.id);
  assert.ok(tripIds.includes('sanshoku_doukou'));
  assert.ok(tripIds.includes('toitoi'));
  assert.ok(tripIds.includes('sanankou'));

  // Shousangen
  const shousangen = parseTileNotation('234m567pPPPFFFCC');
  const evShou = evaluateHand(shousangen, [], baseWinCtx('C'));
  assert.ok(evShou.yaku.some((y) => y.id === 'shousangen'));

  // Sankantsu (3 quads)
  const kanMelds = [
    makeMeld('open_kan', '2m', true),
    makeMeld('open_kan', '5p', true),
    makeMeld('closed_kan', '8s', false),
  ];
  const sankClosed = parseTileNotation('234m99p');
  const evSank = evaluateHand(sankClosed, kanMelds, baseWinCtx('4m'));
  assert.ok(evSank.yaku.some((y) => y.id === 'sankantsu'));
});

test('Evaluates every Yakuman and Double Yakuman accurately', () => {
  // Kokushi Musou 13-Wait (Double Yakuman)
  const koku = parseTileNotation('19m19p19sESWNPFCC');
  const evKoku = evaluateHand(koku, [], baseWinCtx('C'));
  assert.equal(evKoku.isYakuman, true);
  assert.equal(evKoku.yakumanMultiplier, 2);
  assert.ok(evKoku.yaku.some((y) => y.id === 'kokushi_13'));

  // Suuankou Tanki (Double Yakuman)
  const suua = parseTileNotation('111m444p777sEEE99m');
  const evSuua = evaluateHand(suua, [], baseWinCtx('9m', { isTsumo: true }));
  assert.equal(evSuua.isYakuman, true);
  assert.equal(evSuua.yakumanMultiplier, 2);
  assert.ok(evSuua.yaku.some((y) => y.id === 'suuankou_tanki'));

  // Daisangen (Big Three Dragons)
  const dais = parseTileNotation('234mPPPFFFCCC55s');
  const evDais = evaluateHand(dais, [], baseWinCtx('5s'));
  assert.equal(evDais.isYakuman, true);
  assert.ok(evDais.yaku.some((y) => y.id === 'daisangen'));

  // Shousuushii (Little Four Winds)
  const shousuu = parseTileNotation('234mEEESSSWWWNN');
  const evSS = evaluateHand(shousuu, [], baseWinCtx('N'));
  assert.equal(evSS.isYakuman, true);
  assert.ok(evSS.yaku.some((y) => y.id === 'shousuushii'));

  // Daisuushii (Big Four Winds — Double Yakuman open; 4x stacked with Suuankou Tanki when closed)
  const daisuuClosed = parseTileNotation('EEESSSWWWNNN55m');
  const evDSClosed = evaluateHand(daisuuClosed, [], baseWinCtx('5m'));
  assert.equal(evDSClosed.isYakuman, true);
  assert.equal(evDSClosed.yakumanMultiplier, 4);
  assert.ok(evDSClosed.yaku.some((y) => y.id === 'daisuushii'));
  assert.ok(evDSClosed.yaku.some((y) => y.id === 'suuankou_tanki'));

  const evDSOpen = evaluateHand(
    parseTileNotation('SSSWWWNNN55m'),
    [makeMeld('pon', 'E', true)],
    baseWinCtx('5m')
  );
  assert.equal(evDSOpen.isYakuman, true);
  assert.equal(evDSOpen.yakumanMultiplier, 2);
  assert.ok(evDSOpen.yaku.some((y) => y.id === 'daisuushii'));

  // Tsuuiisou (All Honors)
  const tsuu = parseTileNotation('EEESSSPPPFFFCC');
  const evTsuu = evaluateHand(tsuu, [], baseWinCtx('C'));
  assert.equal(evTsuu.isYakuman, true);
  assert.ok(evTsuu.yaku.some((y) => y.id === 'tsuuiisou'));

  // Chinroutou (All Terminals)
  const chinr = parseTileNotation('111m999m111p999s11s');
  const evChinr = evaluateHand(chinr, [], baseWinCtx('1s'));
  assert.equal(evChinr.isYakuman, true);
  assert.ok(evChinr.yaku.some((y) => y.id === 'chinroutou'));

  // Ryuuiisou (All Green)
  const ryuu = parseTileNotation('234s234s666s888sFF');
  const evRyuu = evaluateHand(ryuu, [], baseWinCtx('F'));
  assert.equal(evRyuu.isYakuman, true);
  assert.ok(evRyuu.yaku.some((y) => y.id === 'ryuuiisou'));

  // Chuuren Poutou (Pure 9-Wait Double Yakuman)
  const chuuren = parseTileNotation('11123456789995m');
  const evChuu = evaluateHand(chuuren, [], baseWinCtx('5m'));
  assert.equal(evChuu.isYakuman, true);
  assert.equal(evChuu.yakumanMultiplier, 2);
  assert.ok(evChuu.yaku.some((y) => y.id === 'chuuren_pure'));

  // Suukantsu (Four Quads)
  const fourKans = [
    makeMeld('open_kan', '2m', true),
    makeMeld('open_kan', '5p', true),
    makeMeld('closed_kan', '8s', false),
    makeMeld('open_kan', 'E', true),
  ];
  const ev4K = evaluateHand(parseTileNotation('99p'), fourKans, baseWinCtx('9p'));
  assert.equal(ev4K.isYakuman, true);
  assert.ok(ev4K.yaku.some((y) => y.id === 'suukantsu'));

  // Tenhou & Chiihou
  const simple = parseTileNotation('123m456p789s234m55p');
  const evTen = evaluateHand(simple, [], baseWinCtx('5p', { isTsumo: true, isTenhou: true }));
  assert.ok(evTen.yaku.some((y) => y.id === 'tenhou'));
  const evChii = evaluateHand(simple, [], baseWinCtx('5p', { isTsumo: true, isChiihou: true, seatWind: 'S' }));
  assert.ok(evChii.yaku.some((y) => y.id === 'chiihou'));
});

test('YAKU_CATALOG contains full Riichi Yaku & Yakuman set (>= 38 hands)', () => {
  assert.ok(YAKU_CATALOG.length >= 38);
  const categories = new Set(YAKU_CATALOG.map((c) => c.category));
  assert.ok(categories.has('1 Han'));
  assert.ok(categories.has('2 Han'));
  assert.ok(categories.has('3 Han'));
  assert.ok(categories.has('6 Han'));
  assert.ok(categories.has('Yakuman'));
});

test('AI danger evaluator treats opponent genbutsu discard as 0 danger', () => {
  const match = createMatch('hard', 'east', 42);
  // Mark seat 0 as Riichi and put 5m in seat 0 discards
  match.players[0].isRiichi = true;
  match.players[0].discards.push({
    tile: { id: 'safe-5m', kind: codeToKind('5m') },
    isRiichiDeclaration: true,
    isTsumogiri: false,
  });
  const vis = new Array<number>(34).fill(0);
  const genbutsuDanger = evaluateTileDanger(codeToKind('5m'), match, 1, vis);
  const liveMiddleDanger = evaluateTileDanger(codeToKind('5p'), match, 1, vis);
  assert.equal(genbutsuDanger, 0);
  assert.ok(liveMiddleDanger > 10);
});

test('Game engine runs a clean deterministic deal, human discard, and AI turns', () => {
  let state = createMatch('normal', 'east', 1001);
  assert.equal(state.activeSeat, 0);
  assert.equal(state.players[0].hand.length, 14);
  assert.equal(state.players[1].hand.length, 13);
  assert.equal(state.deadWall.length, 14);
  const initialWall = state.wall.length;
  assert.equal(initialWall, 136 - 14 - 53);

  // Human discards first tile
  const discardId = state.players[0].hand[0].id;
  state = discardTile(state, 0, discardId, false);
  assert.equal(state.players[0].hand.length, 13);
  assert.equal(state.players[0].discards.length, 1);

  // Step AI seats up to 12 turns or until human turn / call / round end
  let guard = 0;
  while (
    state.screen === 'playing' &&
    state.phase === 'waiting_for_discard' &&
    state.activeSeat !== 0 &&
    guard < 12
  ) {
    const decision = chooseAiDiscard(state, state.activeSeat, state.aiDifficulty);
    assert.ok(decision.tileId);
    state = stepAiTurn(state);
    guard++;
  }
  assert.ok(guard > 0);
  assert.ok(state.wall.length < initialWall);
});

test('All 34 tile sprites exist on disk for both Web and C# Avalonia desktop app', () => {
  assert.equal(TILE_CATALOG.length, 34);
  for (const tile of TILE_CATALOG) {
    const webAsset = path.join(process.cwd(), 'public', tile.assetPath.replace(/^\//, ''));
    const avaloniaAsset = path.join(process.cwd(), 'avalonia', 'AkagsiMahjong', 'Assets', 'Tiles', `${tile.code}.png`);
    assert.ok(fs.existsSync(webAsset), `Missing web sprite: ${webAsset}`);
    assert.ok(fs.existsSync(avaloniaAsset), `Missing Avalonia sprite: ${avaloniaAsset}`);
  }
});

test('SettingsViewModel Reduced Motion updates document.body data-reduced-motion attribute', () => {
  const attrs = new Map<string, string>();
  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    body: {
      setAttribute(name: string, value: string) {
        attrs.set(name, value);
      },
      getAttribute(name: string) {
        return attrs.get(name) ?? null;
      },
    },
  };

  try {
    const vm = new SettingsViewModel(new FramePacingScheduler());
    assert.equal(attrs.get('data-reduced-motion'), 'false');
    vm.setReducedMotion(true);
    assert.equal(vm.getSnapshot().reducedMotion, true);
    assert.equal(attrs.get('data-reduced-motion'), 'true');
    vm.setReducedMotion(false);
    assert.equal(vm.getSnapshot().reducedMotion, false);
    assert.equal(attrs.get('data-reduced-motion'), 'false');
  } finally {
    (globalThis as { document?: unknown }).document = prevDoc;
  }
});
