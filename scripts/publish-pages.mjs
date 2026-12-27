import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Reconstruit la branche gh-pages à partir de dist/ sans toucher à la branche courante
// ni à l'index de travail (via un index Git temporaire). Le push reste à faire ensuite.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html manquant : lancez « npm run build » d’abord.');
  process.exit(1);
}

function git(args, { cwd = root, env = {}, allowFailure = false } = {}) {
  try {
    return execFileSync('git', args, {
      cwd,
      env: { ...process.env, ...env },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  } catch (error) {
    if (allowFailure) return null;
    if (error.stderr) process.stderr.write(String(error.stderr));
    throw error;
  }
}

const gitDir = git(['rev-parse', '--absolute-git-dir']);
const indexPath = join(tmpdir(), `goodny-gh-pages-index-${process.pid}`);
const indexEnv = { GIT_INDEX_FILE: indexPath };

try {
  git(['read-tree', '--empty'], { env: indexEnv });
  git(['--git-dir', gitDir, '--work-tree', dist, 'add', '-A', '-f', '--', '.'], {
    cwd: dist,
    env: indexEnv,
  });
  const tree = git(['write-tree'], { env: indexEnv });
  const parent = git(['rev-parse', '--verify', '-q', 'refs/heads/gh-pages'], {
    allowFailure: true,
  });

  if (parent && git(['rev-parse', `${parent}^{tree}`]) === tree) {
    console.log(`GoodNy · gh-pages est déjà à jour (${parent.slice(0, 7)}).`);
  } else {
    const commitArgs = ['commit-tree', tree, '-m', 'Déploie GoodNy sur GitHub Pages.'];
    if (parent) commitArgs.push('-p', parent);
    const commit = git(commitArgs);
    git(['update-ref', 'refs/heads/gh-pages', commit]);
    console.log(
      `GoodNy · gh-pages mis à jour : ${commit.slice(0, 7)}. Pousser avec « git push origin gh-pages ».`,
    );
  }
} finally {
  rmSync(indexPath, { force: true });
}
