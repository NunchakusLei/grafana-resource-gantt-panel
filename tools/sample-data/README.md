# Sample schedule

`make_sample.py` makes the schedule shown on the "Resource Gantt: sample schedule" dashboard. It needs only Python 3.

The schedule is invented: a furniture workshop with 12 orders of bookshelves, desks and chairs. Each order is a process with 6 to 8 steps, and some steps use two resources at once, such as a workbench and the robot arm.

- Planned times come from a simple first-come scheduler in the script.
- Actual times are a simulated execution of the plan with random delays. Steps planned for the last part of the schedule are left not started.

```sh
python3 make_sample.py            # write ../../provisioning/timescaledb/02-schedule-data.sql
python3 make_sample.py --apply    # also load it into the running test database
```
