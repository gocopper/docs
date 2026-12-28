// Shows the docs site at the local main on this Mac, pushed or not. It publishes nothing.
//
// Run the copy of main's version that each merge leaves in the repo's build/, so that an
// out-of-date checkout can't decide what is shown:
//   node build/preview.js          starts the site, or gives the address of the running one
//   node build/preview.js commit   only records which commit main is at, and refreshes the copy
(function () {
	const fs = require("fs");
	const path = require("path");
	const net = require("net");
	const http = require("http");
	const { execFileSync, spawn } = require("child_process");

	// `value` is the port for `serve`. For `commit` it names the repo, which merge.sh needs
	// because it runs a copy from outside it.
	const [, , mode, value] = process.argv;
	// The parent of build/ (or of scripts/).
	const repo = mode === "commit" && value ? value : path.dirname(__dirname);
	const realHome = require("os").userInfo().homedir;
	const dir = path.join(process.env.HOME || realHome, ".cache/copper-docs-preview");
	const siteDir = path.join(dir, "site");
	const stateFile = path.join(dir, "state.json");
	const logFile = path.join(dir, "preview.log");

	const git = (...args) => execFileSync("git", ["-C", repo, ...args], { maxBuffer: 1 << 28 });
	// jj's main, since git's copy of it stays behind after a merge from a jj workspace.
	const mainCommit = () =>
		execFileSync("jj", ["-R", repo, "--ignore-working-copy", "log", "--no-graph", "-r", "main", "-T", "commit_id"], {
			env: toolEnv(),
		})
			.toString()
			.trim();
	const url = (port) => `http://127.0.0.1:${port}/`;
	const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
	const fail = (line) => {
		console.log(line);
		process.exit(1);
	};

	// Puts main's copy of this script and the commit it is at in build/.
	function record(commit) {
		try {
			// The exclude file keeps build/ out of version control, whatever the checkout holds.
			const exclude = path.resolve(repo, git("rev-parse", "--git-path", "info/exclude").toString().trim());
			const current = fs.existsSync(exclude) ? fs.readFileSync(exclude, "utf8") : "";
			if (!/^build\/$/m.test(current)) fs.appendFileSync(exclude, "\nbuild/\n");
			fs.mkdirSync(path.join(repo, "build"), { recursive: true });
			// Renamed into place, so that nothing ever runs or reads half a file.
			const put = (name, content) => {
				const to = path.join(repo, "build", name);
				fs.writeFileSync(`${to}.${process.pid}`, content);
				fs.renameSync(`${to}.${process.pid}`, to);
			};
			put("preview.js", git("show", `${commit}:scripts/preview.js`));
			put("preview.commit", commit + "\n");
			return true;
		} catch (err) {
			console.log(`Could not record the commit: ${err.message}`);
			return false;
		}
	}

	// Makes siteDir hold exactly the files of a commit, touching only those that differ.
	function exportSite(commit) {
		const stage = path.join(dir, "stage");
		fs.rmSync(stage, { recursive: true, force: true });
		fs.mkdirSync(stage, { recursive: true });
		execFileSync("tar", ["-x", "-C", stage], { input: git("archive", "--format=tar", commit) });
		const files = (root) =>
			fs.existsSync(root)
				? fs.readdirSync(root, { recursive: true }).filter((f) => fs.statSync(path.join(root, f)).isFile())
				: [];
		const wanted = new Set(files(stage));
		for (const f of files(siteDir)) if (!wanted.has(f)) fs.rmSync(path.join(siteDir, f));
		for (const f of wanted) {
			const from = path.join(stage, f);
			const to = path.join(siteDir, f);
			if (fs.existsSync(to) && fs.readFileSync(to).equals(fs.readFileSync(from))) continue;
			fs.mkdirSync(path.dirname(to), { recursive: true });
			fs.copyFileSync(from, to);
		}
		fs.rmSync(stage, { recursive: true, force: true });
	}

	function toolEnv() {
		const volta = process.env.VOLTA_HOME || path.join(realHome, ".volta");
		return {
			...process.env,
			VOLTA_HOME: volta,
			PATH: [path.join(volta, "bin"), "/opt/homebrew/bin", "/usr/local/bin", process.env.PATH].join(":"),
		};
	}

	// The long-running half: serves the site and follows main until it is stopped.
	function serve(port) {
		let shown = mainCommit();
		exportSite(shown);
		// A fresh beat is how a later run knows this preview is still alive.
		const beat = () => fs.writeFileSync(stateFile, JSON.stringify({ pid: process.pid, port, beat: Date.now() }));
		beat();
		// mint listens on every network address and has no option for it, so this narrows it to this Mac.
		const shim = path.join(dir, "loopback.cjs");
		fs.writeFileSync(
			shim,
			`const net = require("net");
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...a) {
	if (a[0] && typeof a[0] === "object") a[0] = { ...a[0], host: "127.0.0.1" };
	else if (a[0] === undefined || typeof a[0] === "function") a.unshift(0, "127.0.0.1");
	else if (typeof a[1] === "string") a[1] = "127.0.0.1";
	else a.splice(1, 0, "127.0.0.1");
	return listen.apply(this, a);
};
`,
		);
		// Its own HOME, so that the preview never uses a Mintlify account signed in on this Mac.
		const home = path.join(dir, "home");
		fs.mkdirSync(home, { recursive: true });
		const env = { ...toolEnv(), HOME: home, NODE_OPTIONS: `--require "${shim}"` };
		const mint = spawn("mint", ["dev", "--no-open", "--port", String(port), "--telemetry", "false"], {
			cwd: siteDir,
			env,
			stdio: "inherit",
		});
		mint.on("exit", (code) => process.exit(code ?? 1));
		setInterval(() => {
			try {
				beat();
				const commit = mainCommit();
				if (commit === shown) return;
				exportSite(commit);
				shown = commit;
				record(commit);
			} catch (err) {
				console.log(err.message);
			}
		}, 5000);
	}

	const answers = (port) =>
		new Promise((done) => {
			const req = http.get(url(port), { timeout: 60000 }, (res) => {
				res.resume();
				done(res.statusCode < 400);
			});
			req.on("error", () => done(false));
			req.on("timeout", () => req.destroy());
		});

	const free = (port, host) =>
		new Promise((done) => {
			const server = net.createServer();
			server.once("error", () => done(false));
			server.listen(port, host, () => server.close(() => done(true)));
		});

	// The preview this script started earlier, if it is still running.
	function running() {
		try {
			const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
			process.kill(state.pid, 0);
			return Date.now() - state.beat < 30000 ? state : null;
		} catch {
			return null;
		}
	}

	function show(port, commit) {
		record(commit);
		console.log(`Showing main at ${commit.slice(0, 8)}, on this Mac only.`);
		console.log(`open: ${url(port)}`);
	}

	async function start() {
		const commit = mainCommit();
		fs.mkdirSync(dir, { recursive: true });
		const old = running();
		if (old) {
			if (await answers(old.port)) return show(old.port, commit);
			process.kill(-old.pid); // its own process group, so mint goes with it
			await sleep(2000);
		}
		try {
			execFileSync("mint", ["version"], { env: toolEnv(), stdio: "ignore" });
		} catch {
			fail("The preview tool is missing. In Terminal, run: npm i -g mint. Then press Run again.");
		}
		let port;
		for (let p = 4467; p < 4487 && !port; p++) if ((await free(p, "127.0.0.1")) && (await free(p))) port = p;
		if (!port) fail("Ports 4467 to 4486 are all taken. Quit a program that uses one, then press Run again.");

		const log = fs.openSync(logFile, "w");
		const child = spawn(process.execPath, [__filename, "serve", String(port)], {
			detached: true,
			stdio: ["ignore", log, log],
		});
		let exited = false;
		child.on("exit", () => (exited = true));

		const limit = Date.now() + 8 * 60000;
		let said = 0;
		while (!exited && Date.now() < limit) {
			if (await answers(port)) {
				child.unref();
				return show(port, commit);
			}
			if (Date.now() - said > 15000) {
				console.log("waiting: the docs preview is starting, a few minutes the first time");
				said = Date.now();
			}
			await sleep(1000);
		}
		if (!exited) process.kill(-child.pid);
		console.log(fs.readFileSync(logFile, "utf8").slice(-1500));
		fail(`The preview did not start. Press Run again; if it still fails, send the file ${logFile} to the team.`);
	}

	if (mode === "serve") serve(Number(value));
	else if (mode === "commit") process.exitCode = record(mainCommit()) ? 0 : 1;
	else start().catch((err) => fail(`The preview could not start: ${err.message}`));
})();
