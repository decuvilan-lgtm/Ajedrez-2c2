/**
 * NEXUS V2 rating calculations ported from the Godot domain model.
 * Solo 2C2/1C1 player state and each 2C2 partner-pair state must be stored
 * independently by the caller. This module never mixes those records.
 */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const roundInt = value => Math.sign(value) * Math.floor(Math.abs(value) + 0.5);
const copy = value => ({ ...value });

export class NexusRating {
  static VERSION = 2;
  static DEFAULT_RATING = 1000;
  static MIN_RATING = 100;
  static MAX_RATING = 3000;
  static INITIAL_UNCERTAINTY = 320;
  static MIGRATED_UNCERTAINTY = 180;
  static MIN_UNCERTAINTY = 55;
  static MAX_UNCERTAINTY = 420;
  static PAIR_EFFECT_LIMIT = 120;
  static DEFAULT_VOLATILITY = 0.5;
  static MIN_VOLATILITY = 0.15;
  static MAX_VOLATILITY = 1;
  static PLAYER_K_MIN = 8;
  static PLAYER_K_MAX = 34;
  static PAIR_K_MIN = 8;
  static PAIR_K_MAX = 28;
  static FORM_DECAY = 0.9;
  static VOLATILITY_DECAY = 0.94;
  static UNCERTAINTY_LEARNING_BASE = 0.06;
  static UNCERTAINTY_LEARNING_CONFIDENT = 0.10;
  static FORM_INACTIVITY_HALF_LIFE_DAYS = 30;
  static PAIR_EFFECT_INACTIVITY_HALF_LIFE_DAYS = 45;
  static INACTIVITY_DAYS_FOR_FULL_DRIFT = 365;

  static normalizeOutcome(outcome) {
    const value = String(outcome ?? '').trim().toLowerCase();
    return ['win', 'loss', 'draw'].includes(value) ? value : '';
  }

  static actualScore(outcome) {
    switch (this.normalizeOutcome(outcome)) {
      case 'win': return 1;
      case 'loss': return 0;
      case 'draw': return 0.5;
      default: return -1;
    }
  }

  static expectedScore(myRating, opponentRating) {
    const gap = clamp(Number(opponentRating) - Number(myRating), -1200, 1200);
    return 1 / (1 + Math.pow(10, gap / 400));
  }

  static uncertaintyFactor(uncertainty) {
    return clamp((Number(uncertainty) - this.MIN_UNCERTAINTY) /
      (this.INITIAL_UNCERTAINTY - this.MIN_UNCERTAINTY), 0, 1.35);
  }

  static volatilityFactor(volatility) {
    return clamp(0.65 + clamp(Number(volatility), this.MIN_VOLATILITY, this.MAX_VOLATILITY) * 0.70, 0.75, 1.35);
  }

  static playerK(uncertainty, volatility) {
    const u = clamp(this.uncertaintyFactor(uncertainty) / 1.35, 0, 1);
    const k = this.PLAYER_K_MIN + (this.PLAYER_K_MAX - this.PLAYER_K_MIN) *
      Math.pow(u, 0.72) * this.volatilityFactor(volatility);
    return clamp(k, this.PLAYER_K_MIN, this.PLAYER_K_MAX);
  }

  static pairK(uncertainty) {
    const u = this.uncertaintyFactor(uncertainty);
    return this.PAIR_K_MIN + (this.PAIR_K_MAX - this.PAIR_K_MIN) * clamp(u, 0, 1);
  }

  static formBias(form, uncertainty) {
    return clamp(Number(form), -1, 1) * clamp(Number(uncertainty), 60, 360) * 0.06;
  }

  static effectiveRating(rating, form, uncertainty) {
    return clamp(Number(rating) + this.formBias(form, uncertainty), this.MIN_RATING, this.MAX_RATING);
  }

  static expectedWithState(rating, opponentRating, form = 0, uncertainty = this.INITIAL_UNCERTAINTY) {
    return this.expectedScore(this.effectiveRating(rating, form, uncertainty), opponentRating);
  }

  static ratingDelta(rating, opponentRating, outcome, uncertainty = this.INITIAL_UNCERTAINTY, volatility = this.DEFAULT_VOLATILITY) {
    const expected = this.expectedScore(rating, opponentRating);
    return roundInt(this.playerK(uncertainty, volatility) * (this.actualScore(outcome) - expected));
  }

  static createPlayerState(seed = this.DEFAULT_RATING, now = 0) {
    const rating = clamp(roundInt(seed), this.MIN_RATING, this.MAX_RATING);
    return {
      rating,
      best_rating: rating,
      uncertainty: this.INITIAL_UNCERTAINTY,
      volatility: this.DEFAULT_VOLATILITY,
      form: 0,
      confidence: 0,
      last_activity_at: now,
      nexus_version: this.VERSION
    };
  }

  static applyInactivity(state, now = 0) {
    const out = copy(state);
    const last = Number(out.last_activity_at || 0);
    if (!(now > 0 && last > 0 && now > last)) return out;
    const days = (now - last) / 86400;
    if (days <= 1) return out;
    const drift = this.MIN_UNCERTAINTY +
      (this.MAX_UNCERTAINTY - this.MIN_UNCERTAINTY) *
      clamp(days / this.INACTIVITY_DAYS_FOR_FULL_DRIFT, 0, 1);
    out.uncertainty = clamp(Math.max(Number(out.uncertainty ?? this.INITIAL_UNCERTAINTY), drift),
      this.MIN_UNCERTAINTY, this.MAX_UNCERTAINTY);
    const form = clamp(Number(out.form || 0), -1, 1);
    out.form = form * Math.exp(-days * Math.log(2) / this.FORM_INACTIVITY_HALF_LIFE_DAYS);
    return out;
  }

  static updatePlayer(state, opponentRating, outcome, now = 0) {
    if (!this.normalizeOutcome(outcome)) return copy(state);
    const current = this.applyInactivity(state, now);
    const ratingBefore = clamp(Number(current.rating ?? this.DEFAULT_RATING), this.MIN_RATING, this.MAX_RATING);
    const uncertaintyBefore = clamp(Number(current.uncertainty ?? this.INITIAL_UNCERTAINTY), this.MIN_UNCERTAINTY, this.MAX_UNCERTAINTY);
    const volatilityBefore = clamp(Number(current.volatility ?? this.DEFAULT_VOLATILITY), this.MIN_VOLATILITY, this.MAX_VOLATILITY);
    const formBefore = clamp(Number(current.form || 0), -1, 1);
    const expected = this.expectedWithState(ratingBefore, opponentRating, formBefore, uncertaintyBefore);
    const actual = this.actualScore(outcome);
    const surprise = actual - expected;
    const delta = roundInt(this.playerK(uncertaintyBefore, volatilityBefore) * surprise);
    const ratingAfter = clamp(ratingBefore + delta, this.MIN_RATING, this.MAX_RATING);
    const uncertaintyNorm = clamp((uncertaintyBefore - this.MIN_UNCERTAINTY) /
      (this.INITIAL_UNCERTAINTY - this.MIN_UNCERTAINTY), 0, 1);
    const learning = this.UNCERTAINTY_LEARNING_BASE +
      this.UNCERTAINTY_LEARNING_CONFIDENT * (1 - uncertaintyNorm);
    let uncertaintyAfter = this.MIN_UNCERTAINTY +
      (uncertaintyBefore - this.MIN_UNCERTAINTY) * (1 - learning);
    uncertaintyAfter = clamp(uncertaintyAfter + Math.abs(surprise) * 5.5,
      this.MIN_UNCERTAINTY, this.MAX_UNCERTAINTY);
    const volatilityAfter = clamp(volatilityBefore * this.VOLATILITY_DECAY +
      Math.abs(surprise) * 0.34, this.MIN_VOLATILITY, this.MAX_VOLATILITY);
    const formAfter = clamp(formBefore * this.FORM_DECAY + surprise * 0.78, -1, 1);

    current.rating = roundInt(ratingAfter);
    current.best_rating = Math.max(Number(current.best_rating ?? this.DEFAULT_RATING), current.rating);
    current.uncertainty = uncertaintyAfter;
    current.volatility = volatilityAfter;
    current.form = formAfter;
    current.confidence = clamp(1 - (uncertaintyAfter - this.MIN_UNCERTAINTY) /
      (this.MAX_UNCERTAINTY - this.MIN_UNCERTAINTY), 0, 1);
    current.nexus_version = this.VERSION;
    if (now > 0) current.last_activity_at = now;
    current.last_expected = expected;
    current.last_surprise = surprise;
    current.last_delta = delta;
    return current;
  }

  static makeNewPair(seedStrength = this.DEFAULT_RATING, now = 0) {
    const strength = clamp(roundInt(seedStrength), this.MIN_RATING, this.MAX_RATING);
    return {
      rating: strength,
      best_rating: strength,
      pair_strength: strength,
      pair_uncertainty: this.INITIAL_UNCERTAINTY,
      pair_effect: 0,
      peak_strength: strength,
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      last_activity_at: now,
      last_expected: 0.5,
      last_surprise: 0,
      last_delta: 0,
      nexus_version: this.VERSION
    };
  }

  static applyPairInactivity(pair, now = 0) {
    const out = copy(pair);
    const last = Number(out.last_activity_at || 0);
    if (!(now > 0 && last > 0 && now > last)) return out;
    const days = (now - last) / 86400;
    if (days <= 1) return out;
    const drift = this.MIN_UNCERTAINTY +
      (this.MAX_UNCERTAINTY - this.MIN_UNCERTAINTY) *
      clamp(days / this.INACTIVITY_DAYS_FOR_FULL_DRIFT, 0, 1);
    out.pair_uncertainty = clamp(Math.max(Number(out.pair_uncertainty ?? this.INITIAL_UNCERTAINTY), drift),
      this.MIN_UNCERTAINTY, this.MAX_UNCERTAINTY);
    const pairEffect = clamp(Number(out.pair_effect || 0), -this.PAIR_EFFECT_LIMIT, this.PAIR_EFFECT_LIMIT);
    out.pair_effect = pairEffect * Math.exp(-days * Math.log(2) / this.PAIR_EFFECT_INACTIVITY_HALF_LIFE_DAYS);
    return out;
  }

  static updatePair(pair, opponentPairRating, outcome, teamSeedRating, now = 0) {
    if (!this.normalizeOutcome(outcome)) return copy(pair);
    const current = this.applyPairInactivity(pair, now);
    const ratingBefore = clamp(Number(current.pair_strength ?? current.rating ?? this.DEFAULT_RATING), this.MIN_RATING, this.MAX_RATING);
    const uncertaintyBefore = clamp(Number(current.pair_uncertainty ?? this.INITIAL_UNCERTAINTY), this.MIN_UNCERTAINTY, this.MAX_UNCERTAINTY);
    const pairEffectBefore = clamp(Number(current.pair_effect || 0), -this.PAIR_EFFECT_LIMIT, this.PAIR_EFFECT_LIMIT);
    const actual = this.actualScore(outcome);
    const predictionRating = clamp(ratingBefore + pairEffectBefore, this.MIN_RATING, this.MAX_RATING);
    const expected = this.expectedScore(predictionRating, opponentPairRating);
    const surprise = actual - expected;
    const delta = roundInt(this.pairK(uncertaintyBefore) * surprise);
    const ratingAfter = clamp(ratingBefore + delta, this.MIN_RATING, this.MAX_RATING);

    const baseExpected = this.expectedScore(teamSeedRating, opponentPairRating);
    const synergySignal = actual - baseExpected;
    const pairEffectAfter = clamp(pairEffectBefore + synergySignal * 14 *
      clamp(uncertaintyBefore / this.INITIAL_UNCERTAINTY, 0.35, 1),
      -this.PAIR_EFFECT_LIMIT, this.PAIR_EFFECT_LIMIT);
    const uncertaintyNorm = clamp((uncertaintyBefore - this.MIN_UNCERTAINTY) /
      (this.INITIAL_UNCERTAINTY - this.MIN_UNCERTAINTY), 0, 1);
    const learning = this.UNCERTAINTY_LEARNING_BASE +
      this.UNCERTAINTY_LEARNING_CONFIDENT * (1 - uncertaintyNorm);
    let uncertaintyAfter = this.MIN_UNCERTAINTY +
      (uncertaintyBefore - this.MIN_UNCERTAINTY) * (1 - learning);
    uncertaintyAfter = clamp(uncertaintyAfter + Math.abs(surprise) * 6,
      this.MIN_UNCERTAINTY, this.MAX_UNCERTAINTY);

    current.pair_strength = roundInt(ratingAfter);
    current.rating = roundInt(ratingAfter);
    current.best_rating = Math.max(Number(current.best_rating ?? this.DEFAULT_RATING), current.rating);
    current.peak_strength = Math.max(Number(current.peak_strength ?? this.DEFAULT_RATING), current.pair_strength);
    current.pair_uncertainty = uncertaintyAfter;
    current.pair_effect = pairEffectAfter;
    current.nexus_version = this.VERSION;
    current.last_expected = expected;
    current.last_surprise = surprise;
    current.last_delta = delta;
    if (now > 0) current.last_activity_at = now;
    return current;
  }

  static validatedBestScore(pair) {
    const games = Number(pair.games || 0);
    let strength = Number(pair.peak_strength ?? pair.best_rating ?? pair.rating ?? this.DEFAULT_RATING);
    const uncertainty = Number(pair.pair_uncertainty ?? this.INITIAL_UNCERTAINTY);
    if (games < 3) strength -= 40;
    if (games < 2) strength -= 60;
    strength -= Math.max(0, uncertainty - 100) * 0.05;
    return strength;
  }

  static seedPairStrength(playerRating, partnerRating = this.DEFAULT_RATING) {
    return clamp((Number(playerRating) + Number(partnerRating)) * 0.5, this.MIN_RATING, this.MAX_RATING);
  }

  static canonicalPairKey(playerId, partnerId) {
    const ids = [String(playerId || '').trim(), String(partnerId || '').trim()].sort();
    if (!ids[0] || !ids[1] || ids[0] === ids[1]) return '';
    return ids.map(encodeURIComponent).join('::');
  }
}
