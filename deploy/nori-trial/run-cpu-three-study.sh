#!/usr/bin/env bash
# Dedicated disposable Linux host only. Runs one fresh trial per invocation.
# Inputs: mode (baseline|operational|fixed|token|token-fixed|paced|paced-fixed|stable|stable-fixed|resilient|resilient-fixed), unique Compose project, output directory.
set -Eeuo pipefail
umask 077
mode=${1:?mode required}; project=${2:?project required}; output=${3:?output required}
[[ $mode =~ ^(baseline|operational|fixed|token|token-fixed|paced|paced-fixed|stable|stable-fixed|resilient|resilient-fixed)$ && $project =~ ^zip-nori-3-[a-z0-9-]+$ ]]
[[ $(nproc) -ge 4 ]]
server_cpus=${ZIP_NORI_STUDY_SERVER_CPUS:-0,1,2}; client_cpu=${ZIP_NORI_STUDY_CLIENT_CPU_OVERRIDE:-3}
[[ $server_cpus =~ ^[0-9]+(,[0-9]+){2,3}$ && $client_cpu =~ ^[0-9]+$ ]]
IFS=, read -r -a server_ids <<< "$server_cpus"
processors=${#server_ids[@]}
available=$(lscpu -p=CPU | grep -v '^#')
for cpu in "${server_ids[@]}" "$client_cpu"; do grep -qxF "$cpu" <<< "$available"; done
[[ $(printf '%s\n' "${server_ids[@]}" "$client_cpu" | sort -u | wc -l) -eq $((processors+1)) ]]
[[ $(docker ps -aq --filter "label=com.docker.compose.project=$project" | wc -l) -eq 0 ]]
[[ $(docker volume ls -q --filter "label=com.docker.compose.project=$project" | wc -l) -eq 0 ]]
mkdir -p "$output"
output=$(realpath "$output")
envfile=$(mktemp)
revision=${ZIP_NORI_TRIAL_REVISION:-unrecorded}
{
    printf 'ZIP_NORI_ROOT_PASSWORD=%s\n' "$(openssl rand -hex 32)"
    printf 'ZIP_NORI_APP_PASSWORD=%s\n' "$(openssl rand -hex 32)"
    printf 'ZIP_NORI_JWT_SECRET=%s\n' "$(openssl rand -base64 32)"
    printf 'ZIP_NORI_TRIAL_REVISION=%s\n' "$revision"
    printf 'ZIP_NORI_STUDY_CPUSET=%s\nZIP_NORI_STUDY_PROCESSORS=%s\nZIP_NORI_STUDY_RUNNER_CPUSET=%s,%s\nZIP_NORI_STUDY_CLIENT_CPU=%s\n' "$server_cpus" "$processors" "$server_cpus" "$client_cpu" "$client_cpu"
    if [[ $mode == paced* || $mode == stable* || $mode == resilient* ]]; then
        scan_pause=${ZIP_NORI_STUDY_SCAN_PAUSE_MS:-200}
        worker_poll=${ZIP_NORI_STUDY_WORKER_POLL_MS:-250}
        [[ $scan_pause =~ ^[0-9]{1,4}$ && $worker_poll =~ ^[0-9]{1,4}$ ]]
        (( 10#$scan_pause <= 1000 && 10#$worker_poll >= 100 && 10#$worker_poll <= 1000 ))
        printf 'ZIP_NORI_STUDY_SCAN_PAUSE_MS=%s\nZIP_NORI_STUDY_WORKER_POLL_MS=%s\n' "$scan_pause" "$worker_poll"
    fi
} > "$envfile"
# Same locally built image for every run; no build/pull during the measurements.
override=$(mktemp --suffix=.yml)
api_image=zip-nori-three-study-api:local
if [[ $mode == token* ]]; then api_image=zip-nori-three-study-token-api:local; fi
if [[ $mode == paced* || $mode == stable* || $mode == resilient* ]]; then api_image=zip-nori-three-study-paced-api:local; fi
cat > "$override" <<YAML
services:
  nori-api:
    image: $api_image
  nori-es:
    image: zip-nori-three-study-es:local
  trial:
    image: $api_image
    environment:
      ZIP_NORI_LIST_DIAGNOSTICS: '1'
YAML
compose=(docker compose --env-file "$envfile" -p "$project" -f deploy/nori-trial/compose.yml -f deploy/nori-trial/compose.cpu-study.yml -f deploy/nori-trial/compose.cpu-study-split.yml -f deploy/nori-trial/compose.operational-study.yml)
if [[ $mode != baseline ]]; then compose+=(-f deploy/nori-trial/compose.list-study.yml); fi
if [[ $mode == token* || $mode == paced* || $mode == stable* || $mode == resilient* ]]; then compose+=(-f deploy/nori-trial/compose.token-study.yml); fi
if [[ $mode == paced* || $mode == stable* || $mode == resilient* ]]; then compose+=(-f deploy/nori-trial/compose.paced-study.yml); fi
if [[ $mode == stable* || $mode == resilient* ]]; then compose+=(-f deploy/nori-trial/compose.stable-study.yml); fi
if [[ $mode == resilient* ]]; then compose+=(-f deploy/nori-trial/compose.resilient-study.yml); fi
compose+=(-f "$override")
sample_pid=''; host_sample_pid=''
cleanup() {
    local code=$?
    trap - EXIT
    if [[ -n $sample_pid ]]; then kill "$sample_pid" 2>/dev/null || :; wait "$sample_pid" 2>/dev/null || :; fi
    if [[ -n $host_sample_pid ]]; then kill "$host_sample_pid" 2>/dev/null || :; wait "$host_sample_pid" 2>/dev/null || :; fi
    if [[ $code != 0 && ! -s "$output/result.json" ]]; then
        "${compose[@]}" logs --no-color > "$output/startup-services.log" 2>&1 || :
    fi
    "${compose[@]}" down --volumes --remove-orphans >> "$output/cleanup.log" 2>&1 || code=1
    { docker ps -aq --filter "label=com.docker.compose.project=$project"; docker volume ls -q --filter "label=com.docker.compose.project=$project"; docker network ls -q --filter "label=com.docker.compose.project=$project"; } > "$output/remaining.txt"
    [[ ! -s "$output/remaining.txt" ]] || code=1
    rm -f -- "$envfile" "$override"
    printf '%s\n' "$code" > "$output/exit-code.txt"
    exit "$code"
}
trap cleanup EXIT
"${compose[@]}" config --quiet
"${compose[@]}" up -d --no-build --pull never --wait --wait-timeout 240 nori-api > "$output/startup.log" 2>&1
names=("$project-nori-api-1" "$project-nori-db-1" "$project-nori-es-1")
[[ $(docker network inspect "${project}_default" --format '{{.Internal}}') == true ]]
for name in "${names[@]}"; do
    [[ $(docker inspect "$name" --format '{{.HostConfig.CpusetCpus}} {{len .HostConfig.PortBindings}}') == "$server_cpus 0" ]]
done
{
    printf 'internal='; docker network inspect "${project}_default" --format '{{.Internal}}'
    docker inspect "${names[@]}" --format '{{.Name}} {{.Image}} {{.HostConfig.CpusetCpus}} {{.HostConfig.Memory}} {{.HostConfig.MemorySwap}} {{json .HostConfig.PortBindings}} {{.State.Health.Status}} {{.State.OOMKilled}} {{.RestartCount}} shares={{.HostConfig.CpuShares}}'
    lscpu -e=CPU,CORE,SOCKET,NODE
} > "$output/precheck.txt"
(
    while :; do
        date -u +'%FT%TZ'
        grep -E '^cpu[0-9]* |^procs_(running|blocked)' /proc/stat
        for kind in cpu io memory; do printf '%s ' "$kind"; tr '\n' ';' < "/proc/pressure/$kind"; echo; done
        sleep 1
    done
) > "$output/host-pressure.log" 2>&1 &
host_sample_pid=$!
(
    while :; do
        date -u +'%FT%TZ'
        printf 'load: '; cat /proc/loadavg
        grep -E 'MemAvailable|SwapFree' /proc/meminfo
        ids=$(docker ps -q --filter "label=com.docker.compose.project=$project")
        if [[ -n $ids ]]; then docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}} {{.BlockIO}}' $ids || :; fi
        sleep 5
    done
) > "$output/metrics.log" 2>&1 &
sample_pid=$!
set +e
if [[ $mode == fixed || $mode == token-fixed || $mode == paced-fixed || $mode == stable-fixed || $mode == resilient-fixed ]]; then
    "${compose[@]}" run --no-deps --pull never --rm -T -e ZIP_NORI_OPERATIONAL_TRIAL=0 trial > "$output/run.log" 2>&1
else
    "${compose[@]}" run --no-deps --pull never --rm -T trial > "$output/run.log" 2>&1
fi
trial_code=$?
set -e
grep '^ZIP_NORI_TRIAL_RESULT ' "$output/run.log" | tail -n 1 | cut -c 23- > "$output/result.json" || :
docker exec "${names[1]}" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -D zip -NBe "SELECT DIGEST,COUNT_STAR,ROUND(SUM_TIMER_WAIT/1e12,3),ROUND(MAX_TIMER_WAIT/1e9,3),SUM_ROWS_EXAMINED FROM performance_schema.events_statements_summary_by_digest WHERE SCHEMA_NAME=DATABASE() ORDER BY SUM_TIMER_WAIT DESC LIMIT 20;"' > "$output/mysql-digests.txt" 2>&1 || :
{
    docker inspect "${names[@]}" --format '{{.Name}} {{.Image}} {{.HostConfig.CpusetCpus}} {{.HostConfig.Memory}} {{.HostConfig.MemorySwap}} {{json .HostConfig.PortBindings}} {{.State.Health.Status}} {{.State.OOMKilled}} {{.RestartCount}}'
    docker exec "${names[1]}" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -NBe "SELECT COUNT(*) FROM zip.posts; SELECT COUNT(*) FROM zip.search_index_outbox WHERE pending; SELECT COUNT(*) FROM zip.trial_search_gram;"'
    docker exec "${names[2]}" curl -fsS http://127.0.0.1:9200/posts-comparison/_count
    echo
} > "$output/postcheck.txt" 2>&1 || :
exit "$trial_code"
