// A scripted room that turns by quarter turns. The script moves the ball and plays effects.
// Nothing in it reads the particles back.
import {
	type ParticleDocument,
	type ParticleEffect,
	type ParticleStage,
	type ParticleTrail,
	particlePresets,
	type Quadruple,
	type Triple,
} from "@genavfx/core";
import { MathUtils, Quaternion, type Scene, Vector3 } from "three";
import { ballRadius, createRoom, half, portalAt } from "./showcase-room";

const quarter = Math.PI / 2;
const gravity = 9.81;
const rest = half - ballRadius;
/** Seconds of a turn, its parts and the time added at the end. */
const segment = 6;
const turning = [0.4, 1.4] as const;
const landing = turning[1] + Math.sqrt((2 * rest) / gravity);
const rolling = [landing + 0.15, landing + 1.15] as const;
const leaving = [3 * segment + rolling[1] + 0.3, 3 * segment + 4.4] as const;
const length = 4 * segment + 2;
const landingX = -0.75;
/** +Y to +Z, for effects that lie on the back wall or circle the view axis. */
const facingViewer: Quadruple = [Math.SQRT1_2, 0, 0, Math.SQRT1_2];

const roomDust: ParticleDocument = {
	...particlePresets["floating-dust"],
	id: "room-dust",
	emitters: particlePresets["floating-dust"].emitters.map((emitter) => ({
		...emitter,
		volume: { kind: "box", size: [3.6, 3.6, 1.6] },
		size: [0.03, 0.07],
	})),
};
const smooth = (t: number, [from, to]: readonly [number, number]) =>
	MathUtils.smoothstep(t, from, to);

export function createShowcase(
	scene: Scene,
	stage: ParticleStage,
	say: (caption: string) => void,
) {
	const room = createRoom();
	const { group, ball, gems, crate } = room;
	const point = new Vector3();
	const rotation = new Quaternion();
	let time = 0;
	let next = 0;
	let trail: ParticleTrail | undefined;
	let portal: ParticleEffect | undefined;
	let sparkles: ParticleEffect[] = [];

	const down = (angle = 0) =>
		stage.setGravity([
			Math.sin(angle) * gravity,
			-Math.cos(angle) * gravity,
			0,
		]);
	const ballAt = (): Triple => ball.position.toArray();
	const collect = (index: number) => {
		gems[index].visible = false;
		sparkles[index].stop();
		stage.play("collect-burst", { position: ballAt(), scale: 0.8 });
	};
	const land = () => {
		const position: Triple = [landingX, -half + 0.03, 0];
		stage.play("landing-dust", { position, strength: 1.2 });
		stage.play("impact-ring", { position });
	};
	const turn = () => {
		stage.play("rotation-wind", {
			position: [0, 0, 0.5],
			// The arcs run clockwise for the viewer, like the room.
			normal: [0, 0, -1],
			scale: 2,
			strength: 1.4,
		});
	};
	/** What happens when, in rising order. */
	const script: [at: number, run: () => void][] = [];
	for (let k = 0; k < 4; k++)
		script.push(
			[k * segment + turning[0], turn],
			[k * segment + turning[1], () => down()],
			[k * segment + landing, land],
		);
	const at = (k: number, seconds: number, run: () => void) =>
		script.push([k * segment + seconds, run]);
	at(0, 0, () =>
		stage.play("respawn-burst", { position: [0, -rest, 0], scale: 0.8 }),
	);
	at(0, 0.02, () => say("Ambient dust, sparkles on pickups and a portal loop"));
	at(0, 0.41, () => say("The room turns: gravity and wind arcs turn with it"));
	at(0, landing + 0.01, () => say("Landing dust and an impact ring"));
	at(0, rolling[1], () => {
		collect(0);
		say("A pickup stops its sparkles and bursts");
	});
	at(1, 0.41, () => say("A motion trail follows the ball"));
	at(1, rolling[0] + 0.33, () => {
		crate.visible = false;
		point.setFromMatrixPosition(crate.matrixWorld);
		stage.play("debris-burst", { position: point.toArray(), strength: 1.6 });
		say("A crate breaks into debris");
	});
	at(1, rolling[0] + 0.6, () => {
		stage.setGravity([0, 2.4 * gravity, 0]);
		say("Gravity flips while the debris is in the air");
	});
	at(1, rolling[0] + 1.05, () => down());
	at(2, rolling[1], () => collect(1));
	at(2, 3.7, () => {
		say("One effect on four surfaces, each along its normal");
		const reach = half - 0.03;
		for (const normal of [
			[0, 1, 0],
			[-1, 0, 0],
			[0, -1, 0],
			[1, 0, 0],
		] as const) {
			const position: Triple = [-normal[0] * reach, -normal[1] * reach, 0.3];
			stage.play("landing-dust", { position, normal, strength: 1.5 });
			stage.play("spring-pop", { position, normal });
		}
	});
	at(3, 0.41, () => say("Portal particles are local, so they turn along"));
	at(3, rolling[1], () => collect(2));
	at(3, 4.4, () => {
		stage.play("portal-open", { ...onWall(), scale: 0.6 });
		say("Confetti for reaching the portal");
		for (const side of [-1, 1])
			stage.play("confetti", {
				position: [side * 1.6, -1.7, 0.4],
				normal: [-side * 0.4, 1, 0.1],
				scale: 0.55,
			});
	});
	script.sort((a, b) => a[0] - b[0]);

	/** World pose of the portal, whose parent is the room. */
	function onWall() {
		group.updateWorldMatrix(true, false);
		point.fromArray(portalAt).setZ(portalAt[2] + 0.05);
		group.localToWorld(point);
		rotation.fromArray(facingViewer).premultiply(group.quaternion);
		return {
			position: point.toArray() as Triple,
			rotation: rotation.toArray() as Quadruple,
		};
	}
	function begin() {
		stage.clear();
		time = 0;
		next = 0;
		group.rotation.z = 0;
		group.updateWorldMatrix(true, true);
		for (const object of [...gems, crate]) object.visible = true;
		down();
		stage.play(roomDust, { strength: 1.6 });
		portal = stage.play("portal", { ...onWall(), scale: 0.6 });
		sparkles = gems.map((gem) =>
			stage.play("sparkle", {
				position: gem.getWorldPosition(point).toArray(),
				scale: 0.7,
				strength: 1.4,
			}),
		);
		trail = stage.trail({
			width: 0.42,
			lifetime: 0.35,
			color: "#fff1d8",
			endColor: "#ff9a8d",
			opacity: 0.7,
		});
	}
	/** Pose of the room and the ball at a time of the script. */
	function pose() {
		const k = Math.min(3, Math.floor(time / segment));
		const t = time - k * segment;
		const turned = -quarter * smooth(t, turning);
		group.rotation.z = -quarter * k + turned;
		group.updateWorldMatrix(true, true);
		const { position } = ball;
		if (t < turning[1]) {
			// It keeps to the old floor until the turn is done.
			position.set(Math.sin(turned) * rest, -Math.cos(turned) * rest, 0);
			if (t > turning[0]) down(turned);
		} else if (t < landing) {
			const fall = t - turning[1];
			position.set(
				MathUtils.mapLinear(t, turning[1], landing, -rest, landingX),
				-0.5 * gravity * fall * fall,
				0,
			);
		} else {
			position.set(landingX * (1 - smooth(t, rolling)), -rest, 0);
		}
		ball.scale.setScalar(1);
		if (time < 0.4) ball.scale.setScalar(Math.max(0.001, time / 0.4));
		const squash = t - landing;
		if (squash > 0 && squash < 0.25) {
			const press = 0.3 * Math.sin((squash / 0.25) * Math.PI);
			ball.scale.set(1 + press / 2, 1 - press, 1 + press / 2);
			position.y -= ballRadius * press;
		}
		const leave = smooth(time, leaving);
		if (leave > 0) {
			const target = onWall().position;
			position.lerp(point.fromArray(target), leave);
			position.y += Math.sin(leave * Math.PI) * 0.6;
			ball.scale.setScalar(Math.max(0.001, 1 - leave ** 3));
		}
	}

	return {
		start() {
			scene.add(group, ball);
			begin();
			pose();
		},
		stop() {
			group.removeFromParent();
			ball.removeFromParent();
			stage.clear();
			down();
		},
		update(dt: number) {
			time += dt * stage.timeScale;
			if (time > length) begin();
			pose();
			for (; next < script.length && script[next][0] <= time; next++)
				script[next][1]();
			for (const [i, gem] of gems.entries()) {
				gem.rotation.y = time * 2;
				sparkles[i].place(gem.getWorldPosition(point).toArray());
			}
			const wall = onWall();
			portal?.place(wall.position, wall.rotation);
			if (time < leaving[1]) trail?.extend(ballAt());
			stage.update(dt);
		},
		dispose: room.dispose,
	};
}
