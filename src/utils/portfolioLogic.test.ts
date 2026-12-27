import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPercent,
  filterProjectsByCategory,
  formatDuration,
  formatTimecode,
  parseVideoSource,
  validateContactForm,
} from './portfolioLogic';
import { PORTFOLIO_PROJECTS } from '../data/projects';

test('filterProjectsByCategory returns all or matching projects', () => {
  assert.equal(filterProjectsByCategory(PORTFOLIO_PROJECTS, 'All').length, 6);
  const cinematic = filterProjectsByCategory(PORTFOLIO_PROJECTS, 'Cinematic Edits');
  assert.equal(cinematic.length, 1);
  assert.equal(cinematic[0].id, 'midnight-pass');
  const grading = filterProjectsByCategory(PORTFOLIO_PROJECTS, 'Color Grading');
  assert.equal(grading.length, 1);
  assert.equal(grading[0].isColorGradeSplit, true);
});

test('formatTimecode and formatDuration format time values accurately', () => {
  assert.equal(formatTimecode(0, 24), '00:00:00');
  assert.equal(formatTimecode(65.5, 24), '01:05:12');
  assert.equal(formatTimecode(-3, 24), '00:00:00');
  assert.equal(formatDuration(108), '01:48');
  assert.equal(formatDuration(38), '00:38');
});

test('clampPercent restricts split comparison values to 0..100', () => {
  assert.equal(clampPercent(-12), 0);
  assert.equal(clampPercent(48), 48);
  assert.equal(clampPercent(150), 100);
  assert.equal(clampPercent(Number.NaN), 50);
});

test('validateContactForm validates required fields cleanly', () => {
  const invalid = validateContactForm({
    name: 'A',
    email: 'not-an-email',
    projectType: 'Commercial Videos',
    message: 'Hi',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.message);

  const valid = validateContactForm({
    name: 'Aria Chen',
    email: 'aria@studio.film',
    projectType: 'Cinematic Edits',
    message: 'Looking for a lead editor on a 2-minute launch film.',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('parseVideoSource detects YouTube, Vimeo, direct video, blob, and rejects unsafe schemes', () => {
  assert.deepEqual(parseVideoSource(''), { kind: 'none', src: '' });
  assert.deepEqual(parseVideoSource('javascript:alert(1)'), { kind: 'none', src: '' });
  assert.deepEqual(parseVideoSource('not a url'), { kind: 'none', src: '' });
  assert.deepEqual(parseVideoSource('./videos/showreel.mp4'), {
    kind: 'video',
    src: './videos/showreel.mp4',
  });
  assert.deepEqual(parseVideoSource('blob:http://localhost:3000/abc-123'), {
    kind: 'video',
    src: 'blob:http://localhost:3000/abc-123',
  });
  assert.deepEqual(parseVideoSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), {
    kind: 'youtube',
    src: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&loop=1&playlist=dQw4w9WgXcQ&playsinline=1&rel=0&modestbranding=1&enablejsapi=1',
  });
  assert.deepEqual(parseVideoSource('https://youtu.be/dQw4w9WgXcQ'), {
    kind: 'youtube',
    src: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&loop=1&playlist=dQw4w9WgXcQ&playsinline=1&rel=0&modestbranding=1&enablejsapi=1',
  });
  assert.deepEqual(parseVideoSource('https://vimeo.com/123456789'), {
    kind: 'vimeo',
    src: 'https://player.vimeo.com/video/123456789?autoplay=1&muted=1&loop=1&playsinline=1&api=1',
  });
  assert.deepEqual(parseVideoSource('https://cdn.example.com/reel.mp4'), {
    kind: 'video',
    src: 'https://cdn.example.com/reel.mp4',
  });
});

