<?php
/*
 * Children's names — the server copy of js/core/names.js (same rules, same lists;
 * tools/test-names.mjs checks both). kids_check_name() → ['name' => …] or ['error' => …].
 */

declare(strict_types=1);

const NAMES_BLOCKED = ['fuck', 'shit', 'bullshit', 'shithead', 'shitt', 'shite', 'shitf', 'shitb', 'cunt', 'bitch', 'bastard', 'wank', 'twat', 'bollock', 'arse', 'asshole', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'boob', 'tits', 'porn', 'sex', 'nigg', 'fag', 'retard', 'spastic', 'slut', 'whore', 'nazi', 'hitler', 'rape', 'poo', 'pee', 'fart', 'bum', 'piss', 'crap', 'damn', 'kill', 'die', 'dead', 'idiot', 'stupid', 'loser', 'dumb', 'noob', 'poop', 'suck', 'hate', 'kkk'];
const NAMES_WHOLE = ['shit', 'dick', 'cock', 'sex', 'fag', 'poo', 'pee', 'bum', 'kill', 'die', 'dead', 'arse', 'tits', 'hate', 'suck', 'damn', 'crap', 'dumb', 'rape', 'nazi', 'poop'];

function names_cap(string $w): string {
  $w = mb_strtolower($w);
  return (string) preg_replace_callback("/(^|[-'’])(\\p{L})/u", fn($m) => $m[1] . mb_strtoupper($m[2]), $w);
}

function names_flat(string $w): string {
  $w = mb_strtolower($w);
  if (class_exists('Normalizer')) $w = (string) Normalizer::normalize($w, Normalizer::FORM_D);
  $w = (string) preg_replace('/\p{Mn}/u', '', $w);
  return (string) preg_replace('/[^a-z]/', '', $w);
}

function kids_check_name($v): array {
  $raw = is_string($v) ? trim((string) preg_replace('/\s+/u', ' ', $v)) : '';
  if (class_exists('Normalizer')) $raw = (string) Normalizer::normalize($raw, Normalizer::FORM_C);
  if ($raw === '') return ['error' => 'Type your name first.'];
  if (!preg_match("/^[\\p{L} '’-]+$/u", $raw)) return ['error' => 'Just letters, please.'];
  $words = explode(' ', $raw);
  if (count($words) > 2) return ['error' => 'Two words at most — your first name and your surname (or its first letter).'];
  if (mb_strlen($raw) > 24) return ['error' => "That's a bit long — 24 letters at most."];
  foreach ($words as $w) {
    if (!preg_match("/^\\p{L}+(?:['’-]\\p{L}+)*$/u", $w)) return ['error' => 'Just letters, please.'];
    if (mb_strlen((string) preg_replace("/['’-]/u", '', $w)) > 14) return ['error' => 'That word is too long for a name.'];
  }
  if (mb_strlen((string) preg_replace("/['’-]/u", '', $words[0])) < 2) return ['error' => 'Start with your first name.'];
  if (preg_match('/(\p{L})\1\1/iu', $raw)) return ['error' => 'Please type your name normally.'];
  $flat = array_map('names_flat', $words);
  $joined = implode('', $flat);
  foreach (NAMES_BLOCKED as $b) {
    if (in_array($b, NAMES_WHOLE, true) ? in_array($b, $flat, true) : str_contains($joined, $b)) return ['error' => 'Please choose a different name.'];
  }
  return ['name' => implode(' ', array_map('names_cap', $words))];
}
