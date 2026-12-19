(() => {
    const root = document.querySelector("#glass");
    const canvas = root.querySelector("canvas");
    const caption = root.querySelector("[aria-live]");
    const next = root.querySelector(".hgg-controls .button");
    const pause = root.querySelector(".hgg-pause");
    const list = window.studioData.glass;
    let paused = false;
    let dispose;
    function showStill() {
        const still = root.querySelector(".hgg-still");
        if (!still.hidden)
            return;
        still.hidden = false;
        canvas.hidden = true;
        pause.hidden = true;
        root.querySelector(".hgg-description").textContent = "Select the photograph to see the next portrait.";
        const photo = still.querySelector("img");
        let index = 0;
        const draw = () => {
            const item = list[index];
            photo.src = item.src;
            photo.alt = caption.textContent = item.alt;
            photo.style.objectPosition = (item.focus ?? .5) * 100 + "% center";
        };
        next.onclick = still.onclick = () => { index=(index+1)%list.length; draw(); };
        draw();
        window.addEventListener("studio-change", ({detail})=>{if(detail.includes("glass")) draw();});
        dispose?.();
    }
    /** Deterministic pseudo-random numbers, so a crack pattern can be tested. */
    function rng(seed) {
        let s = seed >>> 0 || 1;
        return () => {
            s ^= s << 13;
            s ^= s >>> 17;
            s ^= s << 5;
            return ((s >>> 0) % 100000) / 100000;
        };
    }
    /** Clip a polygon to the rectangle [0,w]×[0,h] (Sutherland–Hodgman). */
    function clipRect(poly, w, h) {
        const edges = [
            [(p) => p[0] >= 0, (a, b) => { const t = (0 - a[0]) / (b[0] - a[0]); return [0, a[1] + t * (b[1] - a[1])]; }],
            [(p) => p[0] <= w, (a, b) => { const t = (w - a[0]) / (b[0] - a[0]); return [w, a[1] + t * (b[1] - a[1])]; }],
            [(p) => p[1] >= 0, (a, b) => { const t = (0 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), 0]; }],
            [(p) => p[1] <= h, (a, b) => { const t = (h - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), h]; }],
        ];
        let out = poly;
        for (const [inside, cut] of edges) {
            const src = out;
            out = [];
            for (let i = 0; i < src.length; i++) {
                const a = src[i], b = src[(i + 1) % src.length];
                const ia = inside(a), ib = inside(b);
                if (ia)
                    out.push(a);
                if (ia !== ib)
                    out.push(cut(a, b));
            }
            if (!out.length)
                break;
        }
        return out;
    }
    /** Shoelace area of a polygon. */
    function area(poly) {
        let s = 0;
        for (let i = 0; i < poly.length; i++) {
            const a = poly[i], b = poly[(i + 1) % poly.length];
            s += a[0] * b[1] - b[0] * a[1];
        }
        return Math.abs(s) / 2;
    }
    /** Shards of a w×h pane struck at (cx, cy): rings around the impact cut by jittered spokes,
     * small near the impact and large at the edges, clipped to the pane. They tile the pane. */
    function shatter(w, h, cx, cy, seed = 7) {
        const r = rng(seed);
        const spokes = 14;
        const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.05;
        const rings = [0, 0.045, 0.1, 0.17, 0.26, 0.37, 0.5, 0.67, 1].map((k) => k * reach);
        const base = r() * Math.PI * 2;
        // per-ring spoke angles, jittered so no two rings line up
        const ang = rings.map(() => Array.from({ length: spokes }, (_, i) => base + ((i + 0.5 * (r() - 0.5)) / spokes) * Math.PI * 2));
        const at = (ri, si) => {
            const a = ang[ri][si];
            // inner rings wobble; the outer ring is exact and large enough that its straight chords
            // still enclose every corner of the pane
            const last = ri === rings.length - 1;
            const rad = last ? (rings[ri] / Math.cos(Math.PI / spokes)) * 1.15 : rings[ri] * (ri === 0 ? 0 : 0.88 + r() * 0.24);
            return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
        };
        const pts = rings.map((_, ri) => {
            const row = Array.from({ length: spokes }, (_, si) => at(ri, si));
            row.push(row[0]); // the last spoke closes on the first, so the ring has no seam or overlap
            return row;
        });
        const shards = [];
        for (let ri = 0; ri < rings.length - 1; ri++)
            for (let si = 0; si < spokes; si++) {
                const poly = ri === 0 ? [pts[0][0], pts[1][si], pts[1][si + 1]] : [pts[ri][si], pts[ri + 1][si], pts[ri + 1][si + 1], pts[ri][si + 1]];
                const c = clipRect(poly, w, h);
                if (c.length >= 3 && area(c) > 1e-5)
                    shards.push(c);
            }
        return shards;
    }
    /** Timeline of one strike, t seconds after the click. */
    function strike(t) {
        const crack = t < 0 ? 0 : Math.min(1, t / 0.32);
        const burst = t < 0.42 ? 0 : Math.min(1, (t - 0.42) / 1.8);
        const reform = t < 1.95 ? 0 : Math.min(1, (t - 1.95) / 0.55);
        return { crack, burst, reform, done: t >= 2.5 };
    }
    // #endregion
    const FRAMES = [
        { x: 0, y: 0.1, z: 0, s: 1 },
        { x: 3.7, y: 0.9, z: -3.2, s: 0.55 },
        { x: 6.4, y: -0.2, z: -1.2, s: 0.85 },
        { x: 9.6, y: 0.7, z: -4.2, s: 0.5 },
        { x: 12.2, y: 0, z: -0.6, s: 0.95 },
        { x: 15.4, y: 0.8, z: -2.8, s: 0.6 },
    ];
    const SPAN = 18.4;
    const PANE = { w: 2.7, h: 3.5, d: 0.3, rim: 0.2, round: 0.16 };
    /** A rounded rectangle centred on 0,0. */
    function roundedRect(w, h, r, path = new THREE.Shape()) {
        const x = -w / 2, y = -h / 2;
        path.moveTo(x + r, y);
        path.lineTo(x + w - r, y);
        path.quadraticCurveTo(x + w, y, x + w, y + r);
        path.lineTo(x + w, y + h - r);
        path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        path.lineTo(x + r, y + h);
        path.quadraticCurveTo(x, y + h, x, y + h - r);
        path.lineTo(x, y + r);
        path.quadraticCurveTo(x, y, x + r, y);
        return path;
    }
    function renderGlass() {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
        let gl;
        try {
            const context = canvas.getContext("webgl2", { antialias: true, alpha: true });
            if (!context) {
                showStill();
                return;
            }
            gl = new THREE.WebGLRenderer({ canvas, context });
        }
        catch {
            showStill();
            return;
        }
        const unavailable = () => showStill();
        canvas.addEventListener("webglcontextlost", unavailable);
        gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.setClearColor(0x000000, 0);
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x0d0c0b, 8, 18);
        // a soft studio environment, so the acrylic catches real highlights on its bevels
        const pmrem = new THREE.PMREMGenerator(gl);
        const room = new THREE.RoomEnvironment();
        const environment = pmrem.fromScene(room, 0.04);
        room.dispose();
        scene.environment = environment.texture;
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
        camera.position.set(0, 0.1, 6.1);
        scene.add(new THREE.AmbientLight(0xffffff, 1.4));
        const key = new THREE.DirectionalLight(0xffffff, 2.2);
        key.position.set(-3, 5, 6);
        scene.add(key);
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin("anonymous");
        const textures = list.map((im) => {
            // Crop landscape images to the pane without stretching faces.
            const t = loader.load(window.previewImages?.[im.src] ?? im.src, texture => {
                const image = texture.image;
                const ratio = (PANE.w / PANE.h) / (image.width / image.height);
                texture.repeat.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
                texture.offset.set((1 - texture.repeat.x) * (im.focus ?? .5), (1 - texture.repeat.y) / 2);
            }, undefined, unavailable);
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
            return t;
        });
        const sources=list.map(item=>item.src);
        const refresh=({detail})=>{
            if(!detail.includes("glass")) return;
            list.forEach((item,index)=>{
                if(sources[index]===item.src) return;
                const url=item.src;
                sources[index]=url;
                loader.load(url, incoming=>{
                    if(sources[index]===url) {
                        const texture=textures[index];
                        texture.image=incoming.image;
                        const ratio=(PANE.w/PANE.h)/(incoming.image.width/incoming.image.height);
                        texture.repeat.set(Math.min(1,ratio),Math.min(1,1/ratio));
                        texture.offset.set((1-texture.repeat.x)*(item.focus ?? .5),(1-texture.repeat.y)/2);
                        texture.needsUpdate=true;
                    }
                    incoming.dispose();
                },undefined,unavailable);
            });
        };
        window.addEventListener("studio-change",refresh);
        const n = textures.length;
        const disposables = [];
        const keep = (x) => (disposables.push(x), x);
        // the pane: a thick clear acrylic border around the photo, bevelled so its edges catch the light,
        // with a near-invisible sheet of acrylic over the picture for the sheen
        const outerW = PANE.w + PANE.rim * 2, outerH = PANE.h + PANE.rim * 2;
        const ringShape = roundedRect(outerW, outerH, PANE.round);
        ringShape.holes.push(roundedRect(PANE.w, PANE.h, 0.02, new THREE.Path()));
        const bevel = { bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3 };
        const ringGeo = keep(new THREE.ExtrudeGeometry(ringShape, { depth: PANE.d, ...bevel, curveSegments: 6 }));
        ringGeo.translate(0, 0, -PANE.d / 2);
        const ringMat = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 3.2, depthWrite: false }));
        // crisp light along the cut edges of the acrylic, like the bright rims of a real clear block
        const rimGeo = keep(new THREE.EdgesGeometry(ringGeo, 28));
        const rimMat = keep(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
        const sheetGeo = keep(new THREE.ShapeGeometry(roundedRect(outerW, outerH, PANE.round), 6));
        const sheetMat = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.08, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false }));
        const photoGeo = keep(new THREE.PlaneGeometry(PANE.w, PANE.h));
        // clear clamps biting the top edge, a small steel cap where each wire ties on
        const clampGeo = keep(new THREE.BoxGeometry(0.32, 0.42, PANE.d + 0.2));
        const clampMat = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.28, clearcoat: 1, envMapIntensity: 3, depthWrite: false }));
        const clampEdgeGeo = keep(new THREE.EdgesGeometry(clampGeo));
        const capGeo = keep(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 12));
        const capMat = keep(new THREE.MeshStandardMaterial({ color: 0xd8dce3, metalness: 0.9, roughness: 0.25 }));
        const wireMat = keep(new THREE.LineBasicMaterial({ color: 0xb6b6b6, transparent: true, opacity: 0.32 }));
        const crackMat = keep(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
        // shard edges: clear glass that glows where the light catches the break
        const sideMat = keep(new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0x2a3140, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.78, clearcoat: 1, envMapIntensity: 2.4 }));
        const frames = FRAMES.map((f, i) => {
            const group = new THREE.Group();
            group.scale.setScalar(f.s);
            const img = i % n;
            const photoMat = keep(new THREE.MeshBasicMaterial({ map: textures[img] }));
            const photo = new THREE.Mesh(photoGeo, photoMat);
            photo.userData.frame = i;
            group.add(photo);
            const glass = new THREE.Group();
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.renderOrder = 2;
            glass.add(ring);
            glass.add(new THREE.LineSegments(rimGeo, rimMat));
            for (const z of [PANE.d / 2 + 0.036, -PANE.d / 2 - 0.036]) {
                const sheet = new THREE.Mesh(sheetGeo, sheetMat);
                sheet.position.z = z;
                sheet.renderOrder = 3;
                glass.add(sheet);
            }
            group.add(glass);
            const top = outerH / 2;
            for (const sx of [-1, 1]) {
                const x = sx * PANE.w * 0.34;
                const clamp = new THREE.Mesh(clampGeo, clampMat);
                clamp.position.set(x, top - 0.08, 0);
                clamp.renderOrder = 4;
                group.add(clamp);
                const clampEdges = new THREE.LineSegments(clampEdgeGeo, rimMat);
                clampEdges.position.copy(clamp.position);
                group.add(clampEdges);
                const cap = new THREE.Mesh(capGeo, capMat);
                cap.position.set(x, top + 0.2, 0);
                group.add(cap);
                const wg = keep(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, top + 0.27, 0), new THREE.Vector3(x * 0.55, 40, 0)]));
                group.add(new THREE.Line(wg, wireMat));
            }
            scene.add(group);
            return { group, photo, photoMat, glass, img, sway: i * 1.7, lean: 0 };
        });
        const strikeFrame = (fr, u, v, t0) => {
            if (frames.some(frame => frame.hit))
                return;
            if (reduce.matches) {
                fr.img = (fr.img + 1) % n;
                fr.photoMat.map = textures[fr.img];
                return;
            }
            const cx = u * PANE.w, cy = v * PANE.h;
            const polys = shatter(PANE.w, PANE.h, cx, cy, Math.floor(t0 * 1000));
            const next = (fr.img + 1) % n;
            const faceMat = new THREE.MeshBasicMaterial({ map: textures[fr.img], transparent: true });
            const crackPts = [];
            const shards = polys.map((poly) => {
                const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, y)));
                const g = new THREE.ExtrudeGeometry(shape, { depth: PANE.d * 0.85, bevelEnabled: false });
                // caps take the photo: map shape coordinates onto the picture
                const uv = g.getAttribute("uv");
                const pos = g.getAttribute("position");
                for (let k = 0; k < uv.count; k++)
                    uv.setXY(k, pos.getX(k) / PANE.w, pos.getY(k) / PANE.h);
                uv.needsUpdate = true;
                // centre each shard on its own middle so it can spin about itself
                let mx = 0, my = 0;
                for (const [x, y] of poly) {
                    mx += x;
                    my += y;
                }
                mx /= poly.length;
                my /= poly.length;
                g.translate(-mx, -my, -PANE.d * 0.4);
                const m = new THREE.Mesh(g, [faceMat, sideMat]);
                m.position.set(mx - PANE.w / 2, my - PANE.h / 2, 0.02);
                m.userData.home = m.position.clone();
                for (let k = 0; k < poly.length; k++) {
                    const a = poly[k], b = poly[(k + 1) % poly.length];
                    crackPts.push(new THREE.Vector3(a[0] - PANE.w / 2, a[1] - PANE.h / 2, 0.1), new THREE.Vector3(b[0] - PANE.w / 2, b[1] - PANE.h / 2, 0.1));
                }
                m.visible = false;
                fr.group.add(m);
                return m;
            });
            const crackGeo = new THREE.BufferGeometry().setFromPoints(crackPts);
            const crack = new THREE.LineSegments(crackGeo, crackMat);
            fr.group.add(crack);
            const r = rng(Math.floor(t0 * 997) + 3);
            // the blast is strongest at the impact: pieces there burst toward you, the rim mostly drops
            const vel = shards.map((m) => {
                const dx = m.position.x - (cx - PANE.w / 2), dy = m.position.y - (cy - PANE.h / 2);
                const dist = Math.hypot(dx, dy) + 0.15;
                const push = 1.5 / (0.45 + dist);
                return new THREE.Vector3((dx / dist) * push * (0.6 + r() * 0.7), (dy / dist) * push * (0.5 + r() * 0.7) + 0.35, (0.5 + r() * 1.4) * (1.6 / (0.6 + dist)));
            });
            const spin = shards.map(() => new THREE.Vector3((r() - 0.5) * 5, (r() - 0.5) * 5, (r() - 0.5) * 3.5));
            fr.hit = { t0, shards, vel, spin, crack, next, faceMat };
        };
        let W = 1, H = 1;
        let narrow = false;
        const ro = new ResizeObserver(([e]) => {
            W = Math.max(1, e.contentRect.width);
            H = Math.max(1, e.contentRect.height);
            gl.setSize(W, H, false);
            camera.aspect = W / H;
            camera.fov = camera.aspect < 0.8 ? 58 : 42;
            // narrow screens step back so the front pane fits across
            camera.position.z = camera.aspect < 0.8 ? 8.4 : camera.aspect < 1.2 ? 7.4 : 6.1;
            narrow = camera.aspect < 1.1;
            camera.updateProjectionMatrix();
        });
        ro.observe(canvas);
        const ray = new THREE.Raycaster();
        const ndc = new THREE.Vector2(9, 9);
        // the first pane starts front and centre; the first unattended break lands while it still is
        const st = { pan: 0, vel: 0, drag: false, downX: 0, lastX: 0, moved: 0, touched: false, nextAuto: 2.4, hover: -1, px: 0, py: 0, cx: 0, cy: 0 };
        let resumeAt = 0;
        function resume(delay = 0) {
            resumeAt = clock + delay;
            st.nextAuto = resumeAt + 5;
        }
        const pick = (x, y) => {
            ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const hits = ray.intersectObjects(frames.map((f) => f.photo), false);
            return hits.length && hits[0].uv ? { i: hits[0].object.userData.frame, u: hits[0].uv.x, v: hits[0].uv.y } : null;
        };
        const down = (e) => {
            if (!e.isPrimary)
                return;
            st.drag = true;
            st.touched = true;
            st.downX = st.lastX = e.clientX;
            st.moved = 0;
            canvas.setPointerCapture(e.pointerId);
        };
        const move = (e) => {
            const p = pick(e.offsetX, e.offsetY);
            st.hover = p ? p.i : -1;
            st.px = (e.offsetX / W) * 2 - 1;
            st.py = (e.offsetY / H) * 2 - 1;
            canvas.style.cursor = p && !st.drag ? "pointer" : "";
            if (!st.drag)
                return;
            const dx = e.clientX - st.lastX;
            st.lastX = e.clientX;
            st.moved += Math.abs(dx);
            st.pan -= dx * (narrow ? 0.005 : 0.0025);
            st.vel = -dx * 0.6;
        };
        const up = (e) => {
            if (!e.isPrimary) return;
            st.drag = false;
            resume(1.2);
            if (st.moved < 6) {
                const p = pick(e.offsetX, e.offsetY);
                if (p)
                    strikeFrame(frames[p.i], p.u, p.v, clock);
            }
        };
        canvas.addEventListener("pointerdown", down);
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerup", up);
        const cancel = () => { st.drag = false; resume(1.2); };
        canvas.addEventListener("pointercancel", cancel);
        let frontPane = 0;
        function reveal() {
            st.touched = true;
            resume(1.2);
            st.vel = 0;
            strikeFrame(frames[frontPane], 0.48, 0.56, clock);
        }
        let clock = 0;
        let last = performance.now();
        let raf = 0;
        let visible = true;
        let previousRender = 0;
        const frame = () => {
            const now = performance.now();
            if (now - previousRender < 1000 / 48 && !st.drag) {
                raf = visible ? requestAnimationFrame(frame) : 0;
                return;
            }
            previousRender = now;
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            clock += dt;
            const still = reduce.matches || paused;
            if (still)
                st.vel = 0;
            if (!st.drag) {
                if (clock >= resumeAt) st.touched = false;
                st.vel *= Math.exp(-dt * 3);
                st.pan += (still ? 0 : (st.touched ? 0 : narrow ? 0.06 : 0.12) * dt) + st.vel * dt * 0.02;
            }
            // a little parallax: the camera drifts with the pointer so the depth reads
            st.cx += ((still ? 0 : st.px) - st.cx) * Math.min(1, dt * 3);
            st.cy += ((still ? 0 : st.py) - st.cy) * Math.min(1, dt * 3);
            camera.position.x = st.cx * 0.35;
            camera.position.y = 0.1 - st.cy * 0.2;
            camera.lookAt(camera.position.x * 0.5, 0.1, -2);
            // the row wraps, so it pans forever; frames come round again
            let nearest = 0, nearestD = Infinity;
            let front = 0, frontD = Infinity;
            frames.forEach((fr, i) => {
                const f = FRAMES[i];
                const x = ((((f.x - st.pan * 3) % SPAN) + SPAN * 1.5) % SPAN) - SPAN / 2;
                const sw = still ? 0 : Math.sin(clock * 0.7 + fr.sway);
                // the hovered pane turns to face you and comes forward, eased
                fr.lean += ((st.hover === i && !fr.hit ? 1 : 0) - fr.lean) * (still ? 1 : Math.min(1, dt * 6));
                const yaw = (-0.5 + x * -0.04 + sw * 0.06) * (1 - fr.lean * 0.85);
                fr.group.position.set(x, f.y + sw * 0.04, f.z + fr.lean * 0.45);
                fr.group.rotation.set(0.04 * sw, yaw, 0.02 * sw * (1 - fr.lean));
                const d = Math.abs(x) + Math.abs(f.z) * 0.6;
                if (d < nearestD && !fr.hit) {
                    nearestD = d;
                    nearest = i;
                }
                if (d < frontD) {
                    frontD = d;
                    front = i;
                }
                if (fr.hit) {
                    const s = strike(reduce.matches ? 2.6 : clock - fr.hit.t0);
                    const h = fr.hit;
                    crackMat.opacity = Math.max(0.0001, s.crack * (1 - s.burst * 4));
                    h.crack.visible = s.burst < 0.25;
                    if (s.burst > 0) {
                        fr.photoMat.map = textures[h.next];
                        fr.glass.visible = s.reform > 0;
                        fr.glass.scale.setScalar(0.96 + 0.04 * s.reform);
                        const k = s.burst;
                        const tt = k * 1.8;
                        // air drag: the burst opens fast, then the pieces hang and drift down under gravity
                        const travel = (1 - Math.exp(-2.6 * tt)) / 2.6;
                        const fade = 1 - Math.max(0, (k - 0.62) / 0.38);
                        h.shards.forEach((m, j) => {
                            m.visible = k < 1;
                            const home = m.userData.home;
                            m.position.set(home.x + h.vel[j].x * travel * 2.2, home.y + h.vel[j].y * travel * 2.2 - 1.5 * tt * tt * 0.5, home.z + h.vel[j].z * travel * 2.4);
                            m.rotation.set(h.spin[j].x * travel * 2, h.spin[j].y * travel * 2, h.spin[j].z * travel * 2);
                            m.material[0].opacity = fade;
                        });
                        sideMat.opacity = 0.78 * fade;
                    }
                    else {
                        // cracked but whole: the old photo stays until it breaks
                        h.shards.forEach((m) => (m.visible = false));
                    }
                    if (s.done) {
                        h.shards.forEach((m) => {
                            fr.group.remove(m);
                            m.geometry.dispose();
                        });
                        fr.group.remove(h.crack);
                        h.crack.geometry.dispose();
                        h.faceMat.dispose();
                        fr.img = h.next;
                        fr.hit = undefined;
                        fr.glass.visible = true;
                        fr.glass.scale.setScalar(1);
                        sideMat.opacity = 0.78;
                    }
                }
            });
            frontPane = front;
            if (!st.touched && !still && clock > st.nextAuto) {
                st.nextAuto = clock + 6.5;
                strikeFrame(frames[nearest], 0.46, 0.58, clock);
            }
            const description = list[frames[front].img].alt;
            if (caption.textContent !== description)
                caption.textContent = description;
            gl.render(scene, camera);
            raf = visible ? requestAnimationFrame(frame) : 0;
        };
        const io = new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            if (visible && !raf) {
                last = performance.now();
                raf = requestAnimationFrame(frame);
            }
        });
        io.observe(canvas);
        raf = requestAnimationFrame(frame);
        next.onclick = reveal;
        pause.onclick = () => {
            paused = !paused;
            if (!paused)
                resume();
            pause.textContent = paused ? "Resume motion" : "Pause motion";
        };
        dispose = () => {
            window.removeEventListener("studio-change",refresh);
            cancelAnimationFrame(raf);
            io.disconnect();
            ro.disconnect();
            canvas.removeEventListener("webglcontextlost", unavailable);
            canvas.removeEventListener("pointercancel", cancel);
            canvas.removeEventListener("pointerdown", down);
            canvas.removeEventListener("pointermove", move);
            canvas.removeEventListener("pointerup", up);
            frames.forEach((f) => {
                f.hit?.shards.forEach((m) => m.geometry.dispose());
                f.hit?.crack.geometry.dispose();
                f.hit?.faceMat.dispose();
            });
            disposables.forEach((d) => d.dispose());
            environment.dispose();
            pmrem.dispose();
            textures.forEach((t) => t.dispose());
            gl.dispose();
        };
    }
    if (window.THREE && window.IntersectionObserver) {
        try {
            renderGlass();
        }
        catch {
            showStill();
        }
    }
    else
        showStill();
})();
