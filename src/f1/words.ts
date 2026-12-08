/** The words of the F1 widgets, in the plugin's five languages. Race and circuit names stay as Jolpica writes them, in English. */
import type { Localized } from '@kiosko/sdk';
import { L } from '../i18n.ts';
import type { SessionKind } from './jolpica.ts';

export const SESSION_NAMES: Record<SessionKind, Localized> = {
  fp1: L('Practice 1', 'Libres 1', '1. Training', '第一次练习赛', '第一次練習賽'),
  fp2: L('Practice 2', 'Libres 2', '2. Training', '第二次练习赛', '第二次練習賽'),
  fp3: L('Practice 3', 'Libres 3', '3. Training', '第三次练习赛', '第三次練習賽'),
  sprintQuali: L('Sprint qualifying', 'Clasificación sprint', 'Sprint-Qualifying', '冲刺排位赛', '衝刺排位賽'),
  sprint: L('Sprint', 'Sprint', 'Sprint', '冲刺赛', '衝刺賽'),
  quali: L('Qualifying', 'Clasificación', 'Qualifying', '排位赛', '排位賽'),
  race: L('Race', 'Carrera', 'Rennen', '正赛', '正賽'),
};

/** Short forms, for narrow tiles and bars. */
export const SESSION_SHORT: Record<SessionKind, Localized> = {
  fp1: L('FP1', 'L1', 'FP1', '练习1', '練習1'),
  fp2: L('FP2', 'L2', 'FP2', '练习2', '練習2'),
  fp3: L('FP3', 'L3', 'FP3', '练习3', '練習3'),
  sprintQuali: L('SQ', 'CS', 'SQ', '冲排', '衝排'),
  sprint: L('Sprint', 'Sprint', 'Sprint', '冲刺', '衝刺'),
  quali: L('Quali', 'Clasif.', 'Quali', '排位', '排位'),
  race: L('Race', 'Carrera', 'Rennen', '正赛', '正賽'),
};

export const W = {
  round: L('Round {n} of {of}', 'Carrera {n} de {of}', 'Lauf {n} von {of}', '第 {n} 站，共 {of} 站', '第 {n} 站，共 {of} 站'),
  roundShort: L('R{n}/{of}', 'C{n}/{of}', 'L{n}/{of}', '{n}/{of}', '{n}/{of}'),
  today: L('Today', 'Hoy', 'Heute', '今天', '今天'),
  live: L('Live now', 'En directo', 'Jetzt live', '正在进行', '正在進行'),
  startedAgo: L('started {ago}', 'empezó {ago}', 'begann {ago}', '{ago}开始', '{ago}開始'),
  seasonOver: L('Season {season} is over', 'Temporada {season} terminada', 'Saison {season} ist vorbei', '{season} 赛季已结束', '{season} 賽季已結束'),
  champion: L('Champion', 'Campeón', 'Weltmeister', '冠军', '冠軍'),
  nextSeasonStarts: L('Season {season} starts', 'La temporada {season} empieza', 'Saison {season} beginnt', '{season} 赛季开始', '{season} 賽季開始'),
  noCalendar: L('The {season} calendar isn’t out yet', 'El calendario de {season} aún no ha salido', 'Der Kalender {season} ist noch nicht da', '{season} 赛历尚未公布', '{season} 賽曆尚未公布'),
  drivers: L('Drivers', 'Pilotos', 'Fahrer', '车手', '車手'),
  teams: L('Constructors', 'Constructores', 'Konstrukteure', '车队', '車隊'),
  afterRound: L('after round {n} of {of}', 'tras la carrera {n} de {of}', 'nach Lauf {n} von {of}', '第 {n} 站后，共 {of} 站', '第 {n} 站後，共 {of} 站'),
  final: L('final {season}', 'final {season}', 'Endstand {season}', '{season} 最终', '{season} 最終'),
  points: L('pts', 'pts', 'Pkt.', '分', '分'),
  noStandings: L('No standings yet', 'Aún no hay clasificación', 'Noch keine Wertung', '尚无积分榜', '尚無積分榜'),
};
