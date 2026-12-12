// Built-in examples. Names, images and hosts are made up.

export interface Example {
  id: string
  title: string
  story: string
  text: string
}

export const EXAMPLES: Example[] = [
  {
    id: 'checkout-api',
    title: 'An API with the defaults and a liveness probe',
    story: 'Looks finished: four replicas, a liveness probe, the default strategy. There is no readiness probe and no preStop pause.',
    text: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-api
  namespace: shop
spec:
  replicas: 4
  selector:
    matchLabels: { app: checkout-api }
  template:
    metadata:
      labels: { app: checkout-api }
    spec:
      containers:
        - name: api
          image: registry.example.com/shop/checkout-api:2.14.0
          ports:
            - containerPort: 8080
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef: { name: checkout-db, key: url }
          livenessProbe:
            httpGet: { path: /healthz, port: 8080 }
            initialDelaySeconds: 5
`,
  },
  {
    id: 'two-replicas',
    title: 'Two replicas, one allowed down',
    story: 'A readiness probe and a small budget: maxUnavailable 1 and no surge. Half the capacity goes at once, and the load balancers are still sending requests to the pod that stops.',
    text: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: search
  annotations:
    surge/needs: "2"
spec:
  replicas: 2
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 0
      maxUnavailable: 1
  template:
    spec:
      containers:
        - name: search
          image: registry.example.com/search:7.2.1
          ports:
            - containerPort: 9200
          readinessProbe:
            httpGet: { path: /ready, port: 9200 }
            periodSeconds: 10
`,
  },
  {
    id: 'slow-jvm',
    title: 'A slow-starting service with a tight liveness probe',
    story: 'The app needs 70 seconds to warm up, but liveness gives it 30 before restarting it. The long preStop pause also outlasts the grace period.',
    text: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: ledger
  annotations:
    surge/warmup: "70"
    surge/drain: "20"
spec:
  replicas: 3
  template:
    spec:
      terminationGracePeriodSeconds: 30
      containers:
        - name: ledger
          image: registry.example.com/finance/ledger:5.0.3
          ports:
            - containerPort: 8443
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8443 }
            periodSeconds: 5
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: 8443 }
            initialDelaySeconds: 10
            periodSeconds: 10
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 15"]
`,
  },
  {
    id: 'recreate',
    title: 'A worker deployed with Recreate',
    story: 'Recreate stops every pod before starting the new version.',
    text: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: image-worker
spec:
  replicas: 3
  strategy:
    type: Recreate
  template:
    spec:
      containers:
        - name: worker
          image: registry.example.com/media/image-worker:1.9.0
          readinessProbe:
            exec:
              command: ["cat", "/tmp/ready"]
            periodSeconds: 5
`,
  },
  {
    id: 'tidy',
    title: 'A Deployment that rolls cleanly',
    story: 'maxUnavailable 0, a fast readiness probe, minReadySeconds longer than load balancer updates, a preStop pause and enough grace. With an autoscaler and a disruption budget.',
    text: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: storefront
  annotations:
    surge/lag: "4"
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 0
  minReadySeconds: 8
  selector:
    matchLabels: { app: storefront }
  template:
    metadata:
      labels: { app: storefront }
    spec:
      terminationGracePeriodSeconds: 40
      containers:
        - name: web
          image: registry.example.com/storefront:3.3.0
          ports:
            - containerPort: 3000
          readinessProbe:
            httpGet: { path: /ready, port: 3000 }
            periodSeconds: 2
          lifecycle:
            preStop:
              sleep: { seconds: 10 }
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: storefront
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: storefront }
  minReplicas: 6
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 70 } }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: storefront
spec:
  maxUnavailable: 1
  selector:
    matchLabels: { app: storefront }
`,
  },
]
