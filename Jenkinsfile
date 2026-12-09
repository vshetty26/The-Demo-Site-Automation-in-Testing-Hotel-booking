pipeline {
    agent any
    options { timestamps(); timeout(time: 15, unit: 'MINUTES') }
    stages {
        stage('Booking quality gates') {
            steps {
                sh '''
                    set -eu
                    if [ ! -f server.py ]; then cd 03-inncheck; fi
                    mkdir -p target/ci
                    state_dir=$(mktemp -d)
                    python3 server.py --db "$state_dir/booking.sqlite3" > target/ci/fixture.log 2>&1 &
                    fixture=$!
                    trap 'kill "$fixture" 2>/dev/null || true; rm -rf "$state_dir"' EXIT INT TERM
                    for attempt in 1 2 3 4 5; do
                        if curl -fsS http://127.0.0.1:8766/api/rooms > /dev/null; then break; fi
                        sleep 1
                    done
                    curl -fsS http://127.0.0.1:8766/api/rooms > /dev/null
                    failed=0
                    mvn -B test || failed=1
                    if npm ci; then
                        npm test || failed=1
                    else
                        failed=1
                    fi
                    rm -f target/ci/load.jtl
                    if jmeter -n -t load/hotel-load.jmx -l target/ci/load.jtl -j target/ci/jmeter.log; then
                        python3 load/summarize.py target/ci/load.jtl --output target/ci/jmeter-summary.md || failed=1
                    else
                        failed=1
                    fi
                    exit "$failed"
                '''
            }
        }
    }
    post {
        always {
            junit allowEmptyResults: true, testResults: '**/target/surefire-reports/TEST-*.xml'
            archiveArtifacts artifacts: '**/target/evidence/**,**/target/ci/**,**/cypress/screenshots/**', allowEmptyArchive: true
        }
    }
}
