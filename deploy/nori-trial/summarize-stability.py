#!/usr/bin/env python3
"""Summarize one private CPU study output directory without credentials or SQL values."""
import datetime as dt
import hashlib
import json
import pathlib
import re
import statistics
import sys


def epoch(value):
    return dt.datetime.fromisoformat(value.replace('Z', '+00:00')).timestamp()


def rounded(value):
    return round(value, 2)


def host_samples(path):
    samples = []
    for line in path.read_text().splitlines():
        if re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', line):
            samples.append({'time': epoch(line), 'cpus': {}})
            continue
        if not samples:
            continue
        sample = samples[-1]
        parts = line.split()
        if len(parts) >= 9 and re.fullmatch(r'cpu\d*', parts[0]) and parts[1].isdigit():
            sample['cpus'][parts[0]] = list(map(int, parts[1:9]))
        elif parts and parts[0] in ('procs_running', 'procs_blocked'):
            sample[parts[0]] = int(parts[1])
        elif parts and parts[0] in ('cpu', 'io', 'memory') and 'avg10=' in line:
            # Linux PSI some/full are different stall definitions; retain each separately.
            for kind, avg in re.findall(r'(some|full) avg10=([\d.]+)', line):
                sample[parts[0] + '_' + kind] = float(avg)
    for earlier, later in zip(samples, samples[1:]):
        for cpu, counters in later['cpus'].items():
            if cpu not in earlier['cpus']:
                continue
            delta = [b - a for a, b in zip(earlier['cpus'][cpu], counters)]
            total = sum(delta)
            if total > 0 and min(delta) >= 0:
                for key, i in [('idle', 3), ('iowait', 4), ('steal', 7)]:
                    later[key if cpu == 'cpu' else cpu + '_' + key] = 100 * delta[i] / total
    return samples


def pressure_summary(samples, server_cpus=(0, 1, 2)):
    result = {'samples': len(samples)}
    for key in ('idle', 'iowait', 'steal', 'procs_running', 'procs_blocked',
                'cpu_some', 'cpu_full', 'io_some', 'io_full', 'memory_some', 'memory_full'):
        values = [sample[key] for sample in samples if key in sample]
        if values:
            result[key] = {'mean': rounded(statistics.mean(values)), 'min': rounded(min(values)),
                           'max': rounded(max(values))}
    for cpu in sorted({key for row in samples for key in row if re.fullmatch(r'cpu\d+_idle', key)}):
        values = [row[cpu] for row in samples if cpu in row]
        result[cpu] = {'mean': rounded(statistics.mean(values)), 'min': rounded(min(values)), 'max': rounded(max(values))}
    if all(any(f'cpu{i}_idle' in row for row in samples) for i in server_cpus):
        saturated = [s for s in samples if s.get('cpu_some', 0) >= 50 and
                     all(s.get(f'cpu{i}_idle', 100) <= 5 for i in server_cpus)]
        result['serverCpuAllNearSaturatedAndPsi50Samples'] = len(saturated)
    return result


def docker_metrics(path):
    units = {'B': 1 / 1048576, 'KiB': 1 / 1024, 'MiB': 1, 'GiB': 1024}
    samples = []
    for line in path.read_text().splitlines():
        if re.fullmatch(r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ', line):
            samples.append({'utc': line, 'services': {}})
        elif samples:
            row = re.match(r'^(\S+) ([\d.]+)% ([\d.]+)([A-Za-z]+) /', line)
            if row and row[4] in units:
                service = next((name for name in ('nori-api', 'nori-db', 'nori-es', 'trial-run') if name in row[1]), None)
                if service:
                    samples[-1]['services'][service] = (float(row[2]), float(row[3]) * units[row[4]])
            elif line.startswith('load: '):
                samples[-1]['load'] = float(line.split()[1])
    return {'samples': len(samples), 'maxLoad1m': max((row.get('load', 0) for row in samples), default=0),
            'peakCombinedWorkingSetMiB': rounded(max((sum(v[1] for v in row['services'].values())
                                                       for row in samples), default=0)),
            'servicePeakCpuPercent': {service: max((row['services'][service][0] for row in samples
                 if service in row['services']), default=0) for service in ('nori-api', 'nori-db', 'nori-es', 'trial-run')}}


def summarize(path):
    raw = (path / 'result.json').read_bytes()
    result = json.loads(raw)
    load = result.get('operationalLoad') or result.get('fixedLoad') or {}
    rebuild = result.get('rebuild', {})
    log = (path / 'run.log').read_text()
    stage_starts = {name: epoch(stamp) for name, stamp in re.findall(
        r'Operational stage timestamp (\S+) (\S+)', log)}
    server_cpus = tuple(map(int, result.get('cpuTuning', {}).get('cpuAffinity', {}).get('serverCpus', [0, 1, 2])))
    samples = host_samples(path / 'host-pressure.log')
    stages = []
    for stage in load.get('stages', []):
        row = {'name': stage['name'], 'passed': stage['passesPilot'], 'maxInFlight': stage.get('maxInFlight'),
               'operations': {}}
        if row['name'] in stage_starts:
            start = stage_starts[row['name']]
            row['pressure'] = pressure_summary([s for s in samples if start <= s['time'] < start + stage['seconds']], server_cpus)
        for name, op in stage['operations'].items():
            row['operations'][name] = {
                'scheduled': op['scheduled'], 'success': op['successful'], 'dropped': op['dropped'],
                'errors': sum(op.get('errors', {}).values()), 'p95': op['scheduledToResponseMs']['p95'],
                'dispatch95': op['dispatchDelayMs']['p95'], 'fallback': sum(op.get('fallback', {}).values())}
        stages.append(row)
    return {'name': path.name, 'sha256': hashlib.sha256(raw).hexdigest(), 'posts': result['posts'],
            'workloadSha256': result.get('operationalWorkloadSha256'), 'jarSha256': result.get('jarSha256'),
            'cpuTuning': {key: result['cpuTuning'].get(key) for key in
                          ('cpuAffinity', 'pacedTuning', 'timedWorkloadSqlDigests')},
            'passed': load.get('passed'), 'integrityPassed': rebuild.get('integrityPassed'), 'stages': stages,
            'checks': load.get('checks'), 'rebuild': {key: rebuild.get(key) for key in
                ('restart', 'scan', 'quality', 'visibility', 'afterPublish', 'workers')},
            'aliasConfirmationMs': rebuild.get('fallback', {}).get('untilAliasConfirmationMs'),
            'fallbackEquivalence': result.get('fallbackEquivalence'), 'listEquivalence': result.get('listEquivalence'),
            'violationCount': len(result.get('violations', [])), 'hostPressure': pressure_summary(samples, server_cpus),
            'dockerMetrics': docker_metrics(path / 'metrics.log'),
            'resourceRemnants': (path / 'remaining.txt').read_text().splitlines(),
            'exitCode': int((path / 'exit-code.txt').read_text())}


if __name__ == '__main__':
    root = pathlib.Path(sys.argv[1])
    print(json.dumps({'runs': [summarize(p) for p in sorted(root.iterdir())
                              if (p / 'result.json').is_file()]}, ensure_ascii=False, indent=2))
