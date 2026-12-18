import * as THREE from 'three'
import gsap from 'gsap'

export default class Trees
{
    constructor(_options)
    {
        this.objects = _options.objects
        this.materials = _options.materials
        this.camera = _options.camera
        this.sizes = _options.sizes

        this.container = new THREE.Object3D()
        this.container.matrixAutoUpdate = false

        this.items = []
        this.raycaster = new THREE.Raycaster()
        this.pointer = new THREE.Vector2()
        this.pointerDown = null
        this.clickDistanceMax = 6
        this.geometries = this.createBirdGeometries()

        this.collect()
        this.setMouse()
    }

    createBirdGeometries()
    {
        return {
            body: new THREE.BoxGeometry(0.28, 0.14, 0.12),
            head: new THREE.BoxGeometry(0.12, 0.11, 0.11),
            beak: new THREE.ConeGeometry(0.035, 0.09, 4),
            wing: new THREE.BoxGeometry(0.14, 0.24, 0.025),
            eye: new THREE.BoxGeometry(0.025, 0.025, 0.025),
            tail: new THREE.BoxGeometry(0.1, 0.08, 0.02)
        }
    }

    createBird()
    {
        const blue = this.materials.shades.items.blue
        const yellow = this.materials.shades.items.yellow
        const black = this.materials.shades.items.black
        const white = this.materials.shades.items.white

        const root = new THREE.Object3D()

        const body = new THREE.Mesh(this.geometries.body, blue)
        root.add(body)

        const head = new THREE.Mesh(this.geometries.head, blue)
        head.position.set(0.18, 0, 0.02)
        root.add(head)

        const beak = new THREE.Mesh(this.geometries.beak, yellow)
        beak.rotation.z = - Math.PI * 0.5
        beak.position.set(0.28, 0, 0)
        root.add(beak)

        const eyeL = new THREE.Mesh(this.geometries.eye, black)
        eyeL.position.set(0.2, 0.045, 0.05)
        root.add(eyeL)

        const eyeR = new THREE.Mesh(this.geometries.eye, black)
        eyeR.position.set(0.2, - 0.045, 0.05)
        root.add(eyeR)

        const belly = new THREE.Mesh(this.geometries.head, white)
        belly.scale.set(0.7, 0.55, 0.45)
        belly.position.set(0.02, 0, - 0.04)
        root.add(belly)

        const tail = new THREE.Mesh(this.geometries.tail, blue)
        tail.position.set(- 0.18, 0, 0.02)
        tail.rotation.y = 0.35
        root.add(tail)

        const wingL = new THREE.Object3D()
        wingL.position.set(0.02, 0.06, 0.02)
        const wingLMesh = new THREE.Mesh(this.geometries.wing, blue)
        wingLMesh.position.set(0, 0.12, 0)
        wingL.add(wingLMesh)
        root.add(wingL)

        const wingR = new THREE.Object3D()
        wingR.position.set(0.02, - 0.06, 0.02)
        const wingRMesh = new THREE.Mesh(this.geometries.wing, blue)
        wingRMesh.position.set(0, - 0.12, 0)
        wingR.add(wingRMesh)
        root.add(wingR)

        root.userData.wingL = wingL
        root.userData.wingR = wingR

        return root
    }

    collect()
    {
        this.items = []

        for(const object of this.objects.items)
        {
            if(!object.container)
            {
                continue
            }

            object.container.traverse((_child) =>
            {
                if(!(_child instanceof THREE.Mesh))
                {
                    return
                }

                if(!_child.name || !_child.name.match(/^shadeGreen/i))
                {
                    return
                }

                _child.matrixAutoUpdate = true
                _child.userData.treeRestRotation = _child.rotation.clone()
                this.items.push(_child)
            })
        }
    }

    setMouse()
    {
        const getPoint = (_event) =>
        {
            const x = _event.clientX
            const y = _event.clientY
            const width = this.sizes.viewport.width
            const height = this.sizes.viewport.height

            return {
                x,
                y,
                ndcX: (x / width) * 2 - 1,
                ndcY: - (y / height) * 2 + 1
            }
        }

        window.addEventListener('pointerdown', (_event) =>
        {
            if(_event.button !== 0)
            {
                return
            }

            const point = getPoint(_event)
            this.pointerDown = { x: point.x, y: point.y }
        })

        window.addEventListener('pointerup', (_event) =>
        {
            if(_event.button !== 0 || !this.pointerDown)
            {
                return
            }

            const point = getPoint(_event)
            const distance = Math.hypot(point.x - this.pointerDown.x, point.y - this.pointerDown.y)
            this.pointerDown = null

            if(distance > this.clickDistanceMax)
            {
                return
            }

            this.pointer.set(point.ndcX, point.ndcY)
            this.raycaster.setFromCamera(this.pointer, this.camera.instance)

            const intersects = this.raycaster.intersectObjects(this.items, false)

            if(intersects.length)
            {
                const tree = intersects[0].object
                this.sway(tree)

                // 一次飞出 3–7 只，错开起飞形成小群
                const count = 3 + Math.floor(Math.random() * 5)
                for(let i = 0; i < count; i++)
                {
                    const delay = i * (0.04 + Math.random() * 0.07)
                    gsap.delayedCall(delay, () =>
                    {
                        this.spawnBird(tree)
                    })
                }
            }
        })
    }

    sway(_mesh)
    {
        const rest = _mesh.userData.treeRestRotation || _mesh.rotation.clone()
        _mesh.userData.treeRestRotation = rest

        gsap.killTweensOf(_mesh.rotation)
        _mesh.rotation.x = rest.x
        _mesh.rotation.y = rest.y
        _mesh.rotation.z = rest.z

        gsap.timeline()
            .to(_mesh.rotation, { z: rest.z + 0.14, x: rest.x + 0.05, duration: 0.08, ease: 'power1.out' })
            .to(_mesh.rotation, { z: rest.z - 0.16, x: rest.x - 0.06, duration: 0.12, ease: 'power1.inOut' })
            .to(_mesh.rotation, { z: rest.z + 0.09, x: rest.x + 0.03, duration: 0.12, ease: 'power1.inOut' })
            .to(_mesh.rotation, { z: rest.z, x: rest.x, duration: 0.28, ease: 'elastic.out(1, 0.45)' })
    }

    spawnBird(_treeMesh)
    {
        const bird = this.createBird()
        const wingL = bird.userData.wingL
        const wingR = bird.userData.wingR

        const start = new THREE.Vector3()
        _treeMesh.getWorldPosition(start)
        start.z += 0.55

        const angle = Math.random() * Math.PI * 2
        const distance = 3.5 + Math.random() * 2.5
        const end = start.clone()
        end.x += Math.cos(angle) * distance
        end.y += Math.sin(angle) * distance
        end.z += 1.2 + Math.random() * 0.8

        const mid = start.clone().lerp(end, 0.45)
        mid.z += 2.2

        bird.position.copy(start)
        bird.scale.setScalar(0.85)
        this.container.add(bird)

        const flapL = gsap.to(wingL.rotation, {
            x: 0.85,
            duration: 0.1,
            yoyo: true,
            repeat: -1,
            ease: 'sine.inOut'
        })
        const flapR = gsap.to(wingR.rotation, {
            x: - 0.85,
            duration: 0.1,
            yoyo: true,
            repeat: -1,
            ease: 'sine.inOut'
        })

        const sample = (_t) =>
        {
            const oneMinus = 1 - _t
            return new THREE.Vector3(
                oneMinus * oneMinus * start.x + 2 * oneMinus * _t * mid.x + _t * _t * end.x,
                oneMinus * oneMinus * start.y + 2 * oneMinus * _t * mid.y + _t * _t * end.y,
                oneMinus * oneMinus * start.z + 2 * oneMinus * _t * mid.z + _t * _t * end.z
            )
        }

        const progress = { t: 0 }

        gsap.to(progress, {
            t: 1,
            duration: 1.4,
            ease: 'power1.out',
            onUpdate: () =>
            {
                const t = progress.t
                const position = sample(t)
                const next = sample(Math.min(t + 0.02, 1))
                bird.position.copy(position)
                bird.rotation.set(0, 0, Math.atan2(next.y - position.y, next.x - position.x))
            },
            onComplete: () =>
            {
                flapL.kill()
                flapR.kill()
                gsap.to(bird.scale, {
                    x: 0,
                    y: 0,
                    z: 0,
                    duration: 0.2,
                    ease: 'power1.in',
                    onComplete: () =>
                    {
                        this.container.remove(bird)
                    }
                })
            }
        })
    }
}
