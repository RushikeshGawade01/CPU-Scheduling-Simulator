// Process class definition
class Process {
  constructor(pid, arrivalTime, cpuBurst, ioRequests) {
    this.pid = pid
    this.arrivalTime = Number.parseInt(arrivalTime)
    this.cpuBurst = Number.parseInt(cpuBurst)

    // Parse I/O requests
    // Format: [{cpuTime: x, ioBurst: y}, ...]
    this.ioRequests = this.parseIORequests(ioRequests)

    // Calculate total I/O burst
    this.totalIoBurst = this.ioRequests.reduce((sum, req) => sum + req.ioBurst, 0)

    // For simulation tracking
    this.remainingCpuBurst = Number.parseInt(cpuBurst)
    this.cpuTimeExecuted = 0
    this.status = "NEW" // 'NEW', 'READY', 'RUNNING', 'BLOCKED', 'TERMINATED'
    this.completionTime = 0
    this.waitingTime = 0
    this.turnaroundTime = 0
    this.waitTimeCount = 0

    // Current I/O request being processed
    this.currentIoRequest = null
    this.remainingIoBurst = 0
    this.ioCompletionTime = 0
    this.nextIoRequestIndex = 0

    // For Gantt chart
    this.cpuExecutionIntervals = []
    this.ioExecutionIntervals = []
    this.colorIndex = -1

    // Track start times for current CPU and I/O bursts
    this.cpuStartTime = -1
    this.ioStartTime = -1
  }

  // Parse I/O requests from string format
  parseIORequests(ioRequestsStr) {
    if (!ioRequestsStr || ioRequestsStr.trim() === "") {
      return []
    }

    // Split by semicolon for multiple requests
    const requests = ioRequestsStr.split(";")

    return requests
      .map((req) => {
        const [cpuTime, ioBurst] = req.split(",").map((val) => Number.parseInt(val.trim()))
        return { cpuTime, ioBurst }
      })
      .sort((a, b) => a.cpuTime - b.cpuTime) // Sort by CPU time
  }

  // Check if process has an I/O request at the current CPU time
  hasIoRequestAtTime(cpuTime) {
    if (this.nextIoRequestIndex >= this.ioRequests.length) {
      return false
    }

    return this.ioRequests[this.nextIoRequestIndex].cpuTime === cpuTime
  }

  // Get the next I/O request
  getNextIoRequest() {
    if (this.nextIoRequestIndex >= this.ioRequests.length) {
      return null
    }

    const request = this.ioRequests[this.nextIoRequestIndex]
    this.nextIoRequestIndex++
    return request
  }

  // Reset process state for simulation
  reset() {
    this.remainingCpuBurst = this.cpuBurst
    this.cpuTimeExecuted = 0
    this.status = "NEW"
    this.completionTime = 0
    this.waitingTime = 0
    this.turnaroundTime = 0
    this.waitTimeCount = 0
    this.currentIoRequest = null
    this.remainingIoBurst = 0
    this.ioCompletionTime = 0
    this.nextIoRequestIndex = 0
    this.cpuExecutionIntervals = []
    this.ioExecutionIntervals = []
    this.cpuStartTime = -1
    this.ioStartTime = -1
  }

  // Format I/O requests for display
  formatIoRequests() {
    if (this.ioRequests.length === 0) {
      return "None"
    }

    return this.ioRequests.map((req) => `${req.cpuTime},${req.ioBurst}`).join("; ")
  }

  // Get status with color class
  getStatusClass() {
    switch (this.status) {
      case "NEW":
        return "status-new"
      case "READY":
        return "status-ready"
      case "RUNNING":
        return "status-running"
      case "BLOCKED":
        return "status-blocked"
      case "TERMINATED":
        return "status-terminated"
      default:
        return ""
    }
  }
}

// Simulator class
class Scheduler {
  constructor() {
    this.processes = []
    this.readyQueue = []
    this.ioQueue = []
    this.currentTime = 0
    this.runningProcess = null
    this.ioProcess = null
    this.isRunning = false
    this.timeUnit = 1 // Each step is 1 time unit
    this.simulationSpeed = 500 // milliseconds
    this.simulationInterval = null
    this.colorMap = new Map() // Maps PIDs to color indexes
    this.nextColorIndex = 0 // Keep track of next color index to assign

    // Resource limits
    this.maxProcesses = 32
    this.maxCpuBurst = 100
    this.maxIoRequests = 10

    // Event logging
    this.events = []
    this.maxEvents = 100 // Maximum number of events to display
  }

  // Add a new process
  addProcess(process) {
    // Check if we've reached the maximum number of processes
    if (this.processes.length >= this.maxProcesses) {
      alert(`Cannot add more processes. Maximum limit of ${this.maxProcesses} processes reached.`)
      return
    }

    // Check if CPU burst exceeds maximum
    if (process.cpuBurst > this.maxCpuBurst) {
      alert(`CPU burst exceeds maximum limit of ${this.maxCpuBurst} time units.`)
      return
    }

    // Check if I/O requests exceed maximum
    if (process.ioRequests.length > this.maxIoRequests) {
      alert(`Number of I/O requests exceeds maximum limit of ${this.maxIoRequests} per process.`)
      return
    }

    // Ensure consistent color assignment for each unique process ID
    if (!this.colorMap.has(process.pid)) {
      process.colorIndex = this.nextColorIndex % 16 // We have 16 colors
      this.colorMap.set(process.pid, process.colorIndex)
      this.nextColorIndex++
    } else {
      process.colorIndex = this.colorMap.get(process.pid)
    }

    this.processes.push(process)
    this.updateProcessTable()
  }

  // Clear all processes
  clearProcesses() {
    this.processes = []
    this.colorMap.clear()
    this.nextColorIndex = 0
    this.updateProcessTable()
    this.reset()
  }

  // Reset the simulation
  reset() {
    // Reset simulation state
    this.readyQueue = []
    this.ioQueue = []
    this.currentTime = 0
    this.runningProcess = null
    this.ioProcess = null
    this.isRunning = false
    this.events = []

    // Reset process states
    for (const process of this.processes) {
      process.reset()
    }

    // Reset UI
    this.updateUI()
    this.clearGanttCharts()
    this.updateEventLog()
    document.getElementById("start-simulation").disabled = false
    document.getElementById("pause-simulation").disabled = true
  }

  // Start the simulation
  start() {
    if (this.processes.length === 0) {
      alert("Please add at least one process before starting the simulation.")
      return
    }

    if (this.isRunning) return

    this.isRunning = true
    document.getElementById("start-simulation").disabled = true
    document.getElementById("pause-simulation").disabled = false

    this.simulationInterval = setInterval(() => this.step(), this.simulationSpeed)
  }

  // Pause the simulation
  pause() {
    this.isRunning = false
    document.getElementById("start-simulation").disabled = false
    document.getElementById("pause-simulation").disabled = true
    clearInterval(this.simulationInterval)
  }

  // Single step of the simulation
  step() {
    // Check for arriving processes
    this.checkForArrivingProcesses()

    // Update statuses (handles I/O completion and running process conditions)
    this.updateProcessStatus()

    // Schedule CPU if needed
    this.scheduleCPU()

    // Schedule I/O if the I/O device is free and there are pending I/O requests
    this.scheduleIO()

    // Update waiting times in the ready queue
    this.updateWaitingTimes()

    // Execute CPU and I/O bursts for the running and I/O processes
    this.executeProcesses()

    // Check if simulation is complete
    if (this.isSimulationComplete()) {
      this.pause()
      this.calculateMetrics()
      this.logEvent(`Simulation completed at time ${this.currentTime}`)
    } else {
      this.currentTime += this.timeUnit
    }
    this.updateUI()
    this.updateEventLog()
  }

  // Check for arriving processes
  checkForArrivingProcesses() {
    for (const process of this.processes) {
      if (process.status === "NEW" && process.arrivalTime <= this.currentTime) {
        process.status = "READY"
        this.readyQueue.push(process)
        this.logEvent(`Time ${this.currentTime}: Process ${process.pid} arrived and moved to ready queue.`)
      }
    }
  }

  // Update process status and handle I/O requests & CPU completion
  updateProcessStatus() {
    // Check if an I/O process has completed its I/O burst
    if (this.ioProcess && this.ioProcess.remainingIoBurst <= 0) {
      const startTime = this.ioProcess.ioStartTime
      this.ioProcess.ioExecutionIntervals.push({ start: startTime, end: this.currentTime })
      this.ioProcess.status = "READY"
      this.readyQueue.push(this.ioProcess)
      this.logEvent(`Time ${this.currentTime}: Process ${this.ioProcess.pid} completed I/O.`)
      this.ioProcess = null
    }

    // Check if the running process needs to request I/O or has finished its CPU burst
    if (this.runningProcess) {
      // Check if process has an I/O request at current CPU time executed
      if (this.runningProcess.hasIoRequestAtTime(this.runningProcess.cpuTimeExecuted)) {
        // Record the CPU execution up to now
        const cpuStart = this.runningProcess.cpuStartTime
        this.runningProcess.cpuExecutionIntervals.push({ start: cpuStart, end: this.currentTime })

        // Get the I/O request
        const ioRequest = this.runningProcess.getNextIoRequest()

        if (ioRequest.ioBurst > 0) {
          // Process has a nonzero I/O burst, so block and schedule I/O
          this.runningProcess.status = "BLOCKED"
          this.runningProcess.currentIoRequest = ioRequest
          this.runningProcess.remainingIoBurst = ioRequest.ioBurst
          this.ioQueue.push(this.runningProcess)
          this.logEvent(
            `Time ${this.currentTime}: Process ${this.runningProcess.pid} requested I/O (burst: ${ioRequest.ioBurst}).`,
          )
          this.runningProcess = null
        } else {
          // Process has 0 I/O burst so do not block; continue running on CPU
          this.runningProcess.cpuStartTime = this.currentTime
          this.logEvent(
            `Time ${this.currentTime}: Process ${this.runningProcess.pid} had I/O request with 0 burst, continuing CPU execution.`,
          )
        }
      } else if (this.runningProcess.remainingCpuBurst <= 0) {
        const cpuStart = this.runningProcess.cpuStartTime
        this.runningProcess.cpuExecutionIntervals.push({ start: cpuStart, end: this.currentTime })
        this.runningProcess.status = "TERMINATED"
        this.runningProcess.completionTime = this.currentTime
        this.logEvent(`Time ${this.currentTime}: Process ${this.runningProcess.pid} completed execution.`)
        this.runningProcess = null
      }
    }
  }

  // CPU scheduling (SRTN)
  scheduleCPU() {
    if (this.readyQueue.length === 0) return
    // Sort readyQueue by remaining CPU burst time
    this.readyQueue.sort((a, b) => a.remainingCpuBurst - b.remainingCpuBurst)

    // If no process is running, pick one from the ready queue
    if (!this.runningProcess) {
      this.runningProcess = this.readyQueue.shift()
      this.runningProcess.status = "RUNNING"
      this.runningProcess.cpuStartTime = this.currentTime

      this.logEvent(`Time ${this.currentTime}: Process ${this.runningProcess.pid} started execution.`)
    }
    // Preemption: if the first ready process has less remaining CPU burst than the running one, preempt
    else if (this.readyQueue[0].remainingCpuBurst < this.runningProcess.remainingCpuBurst) {
      const cpuStart = this.runningProcess.cpuStartTime
      this.runningProcess.cpuExecutionIntervals.push({ start: cpuStart, end: this.currentTime })
      this.runningProcess.status = "READY"
      this.readyQueue.push(this.runningProcess)
      this.logEvent(`Time ${this.currentTime}: Process ${this.runningProcess.pid} preempted.`)

      this.runningProcess = this.readyQueue.shift()
      this.runningProcess.status = "RUNNING"
      this.runningProcess.cpuStartTime = this.currentTime

      this.logEvent(`Time ${this.currentTime}: Process ${this.runningProcess.pid} started execution.`)
    }
  }
  // I/O scheduling (FCFS) - directly using the current I/O queue
  scheduleIO() {
    if (!this.ioProcess && this.ioQueue.length > 0) {
      this.ioProcess = this.ioQueue.shift()
      this.ioProcess.ioStartTime = this.currentTime
      this.logEvent(`Time ${this.currentTime}: Process ${this.ioProcess.pid} started I/O operation.`)
    }
  }

  // Update waiting times for processes in ready queue
  updateWaitingTimes() {
    for (const process of this.readyQueue) {
      process.waitingTime += this.timeUnit
    }
  }

  // Execute processes (advance CPU and I/O bursts)
  executeProcesses() {
    if (this.runningProcess) {
      this.runningProcess.remainingCpuBurst -= this.timeUnit
      this.runningProcess.cpuTimeExecuted += this.timeUnit
    }
    if (this.ioProcess) {
      this.ioProcess.remainingIoBurst -= this.timeUnit
      if (this.ioProcess.remainingIoBurst <= 0) {
        this.ioProcess.ioCompletionTime = this.currentTime + this.timeUnit
      }
    }
  }

  // Check if simulation is complete
  isSimulationComplete() {
    for (const process of this.processes) {
      if (process.status !== "TERMINATED") {
        return false
      }
    }
    return true
  }

  // Calculate and display final metrics
  calculateMetrics() {
    let totalWaitingTime = 0
    let totalTurnaroundTime = 0

    for (const process of this.processes) {
      // Turnaround time = Completion Time - Arrival Time
      process.turnaroundTime = process.completionTime - process.arrivalTime
      totalTurnaroundTime += process.turnaroundTime
      totalWaitingTime += process.waitingTime
    }

    const avgWaitingTime = totalWaitingTime / this.processes.length
    const avgTurnaroundTime = totalTurnaroundTime / this.processes.length

    document.getElementById("avg-waiting").textContent = avgWaitingTime.toFixed(2)
    document.getElementById("avg-turnaround").textContent = avgTurnaroundTime.toFixed(2)

    this.updateMetricsTable()
  }

  // Log events for debugging and UI display
  logEvent(message) {
    this.events.push({ time: this.currentTime, message })
    // Keep only the last maxEvents
    if (this.events.length > this.maxEvents) {
      this.events.shift()
    }
    console.log(message)
  }

  // Update the event log display
  updateEventLog() {
    const eventLogEl = document.getElementById("event-log")
    eventLogEl.innerHTML = ""

    // Display events in reverse chronological order (newest first)
    for (let i = this.events.length - 1; i >= 0; i--) {
      const event = this.events[i]
      const eventItem = document.createElement("div")
      eventItem.className = "event-item"
      eventItem.innerHTML = `<span class="event-time">T=${event.time}:</span> ${event.message}`
      eventLogEl.appendChild(eventItem)
    }
  }

  // Update the UI based on current state
  updateUI() {
    // Update current time display
    document.getElementById("current-time-value").textContent = this.currentTime

    // Update ready queue display
    const readyQueueEl = document.getElementById("ready-queue")
    readyQueueEl.innerHTML = ""
    for (const process of this.readyQueue) {
      const item = document.createElement("span")
      item.className = `queue-item process-${process.colorIndex}`
      item.textContent = `${process.pid} (${process.remainingCpuBurst})`
      item.title = `Remaining CPU Burst: ${process.remainingCpuBurst}`
      readyQueueEl.appendChild(item)
    }

    // Update I/O queue display
    const ioQueueEl = document.getElementById("io-queue")
    ioQueueEl.innerHTML = ""
    for (const process of this.ioQueue) {
      const item = document.createElement("span")
      item.className = `queue-item process-${process.colorIndex}`
      item.textContent = `${process.pid} (${process.remainingIoBurst})`
      item.title = `Remaining I/O Burst: ${process.remainingIoBurst}`
      ioQueueEl.appendChild(item)
    }

    // Update process table to show current status
    this.updateProcessTable()

    // Update Gantt charts
    this.updateGanttCharts()
  }

  // Update the process table
  updateProcessTable() {
    const tableBody = document.getElementById("process-table-body")
    tableBody.innerHTML = ""

    // Create a PID‑sorted copy of the processes
    const sorted = this.processes
      .slice() // shallow copy
      .sort((a, b) => a.pid.localeCompare(b.pid))

    // Render rows in sorted order, but keep track of original index
    sorted.forEach((proc) => {
      // find original index in this.processes
      const originalIndex = this.processes.indexOf(proc)
      const row = document.createElement("tr")
      row.innerHTML = `
            <td>${proc.pid}</td>
            <td>${proc.arrivalTime}</td>
            <td>${proc.cpuBurst}</td>
            <td>${proc.formatIoRequests()}</td>
            <td><span class="status-badge ${proc.getStatusClass()}">${proc.status}</span></td>
            <td>
              <button class="action-btn" data-index="${originalIndex}">
                Remove
              </button>
            </td>
          `
      tableBody.appendChild(row)
    })

    // Re‑attach Remove listeners
    document.querySelectorAll(".action-btn").forEach((button) => {
      button.addEventListener("click", (e) => {
        const idx = Number.parseInt(e.target.getAttribute("data-index"), 10)
        if (this.isRunning) {
          alert("Pause simulation before removing a process.")
          return
        }
        this.removeProcess(idx)
      })
    })
  }

  // Update metrics table
  updateMetricsTable() {
    const tableBody = document.getElementById("metrics-table-body")
    tableBody.innerHTML = ""

    // Sort processes by PID for the metrics table
    const sortedProcesses = [...this.processes].sort((a, b) => a.pid.localeCompare(b.pid))

    for (const process of sortedProcesses) {
      const row = document.createElement("tr")

      row.innerHTML = `
                <td>${process.pid}</td>
                <td>${process.arrivalTime}</td>
                <td>${process.completionTime}</td>
                <td>${process.cpuBurst}</td>
                <td>${process.totalIoBurst}</td>
                <td>${process.turnaroundTime}</td>
                <td>${process.waitingTime}</td>
            `

      tableBody.appendChild(row)
    }
  }

  // Initialize and update the timeline for Gantt charts
  initializeTimeline(timelineId, chartContentId, maxTime) {
    const timelineEl = document.getElementById(timelineId)
    const chartContentEl = document.getElementById(chartContentId)

    // Clear previous content
    timelineEl.innerHTML = ""
    chartContentEl.innerHTML = ""

    // Add time markers
    for (let t = 0; t <= maxTime; t++) {
      const marker = document.createElement("div")
      marker.className = "time-marker"
      marker.textContent = t
      timelineEl.appendChild(marker)
    }

    // Set width based on max time
    const width = Math.max(50 * (maxTime + 1), 800)
    timelineEl.style.width = `${width}px`
    chartContentEl.style.width = `${width}px`

    return chartContentEl
  }

  // Update Gantt charts based on process execution intervals
  updateGanttCharts() {
    // Determine max time for charts
    const maxTime = Math.max(this.currentTime, ...this.processes.map((p) => p.completionTime || 0))

    // Initialize timelines
    const cpuChartEl = this.initializeTimeline("cpu-timeline", "cpu-chart-content", maxTime)
    const ioChartEl = this.initializeTimeline("io-timeline", "io-chart-content", maxTime)

    // Create CPU Gantt chart
    for (const process of this.processes) {
      for (const interval of process.cpuExecutionIntervals) {
        this.createGanttBar(cpuChartEl, interval.start, interval.end, process.pid, "cpu", process.colorIndex)
      }

      // Add current running process if applicable
      if (process === this.runningProcess && process.cpuStartTime >= 0) {
        this.createGanttBar(cpuChartEl, process.cpuStartTime, this.currentTime, process.pid, "cpu", process.colorIndex)
      }
    }

    // Create I/O Gantt chart
    for (const process of this.processes) {
      for (const interval of process.ioExecutionIntervals) {
        this.createGanttBar(ioChartEl, interval.start, interval.end, process.pid, "io", process.colorIndex)
      }

      // Add current I/O process if applicable
      if (process === this.ioProcess && process.ioStartTime >= 0) {
        this.createGanttBar(ioChartEl, process.ioStartTime, this.currentTime, process.pid, "io", process.colorIndex)
      }
    }
  }

  // Create a Gantt bar for process execution
  createGanttBar(containerEl, start, end, pid, type, colorIndex) {
    const bar = document.createElement("div")
    bar.className = `gantt-bar gantt-bar-${type} process-${colorIndex}`
    const duration = end - start

    // Position and size
    bar.style.left = `${start * 50}px`
    bar.style.width = `${duration * 50}px`

    // Content
    bar.textContent = pid
    bar.title = `${pid} (${start} - ${end})`

    containerEl.appendChild(bar)
  }

  // Clear Gantt charts
  clearGanttCharts() {
    document.getElementById("cpu-timeline").innerHTML = ""
    document.getElementById("cpu-chart-content").innerHTML = ""
    document.getElementById("io-timeline").innerHTML = ""
    document.getElementById("io-chart-content").innerHTML = ""

    // Reset metrics table
    document.getElementById("metrics-table-body").innerHTML = ""
    document.getElementById("avg-waiting").textContent = "0"
    document.getElementById("avg-turnaround").textContent = "0"
  }

  removeProcess(index) {
    const pid = this.processes[index].pid

    // 1. remove from master list
    this.processes.splice(index, 1)

    // 2. remove from ready / I/O queues
    this.readyQueue = this.readyQueue.filter((p) => p.pid !== pid)
    this.ioQueue = this.ioQueue.filter((p) => p.pid !== pid)

    // 3. if it was currently running on CPU or I/O, clear those slots
    if (this.runningProcess && this.runningProcess.pid === pid) {
      this.runningProcess = null
    }
    if (this.ioProcess && this.ioProcess.pid === pid) {
      this.ioProcess = null
    }

    // 4. re‑draw table and queues
    this.updateProcessTable()
    this.updateUI()
  }
}

// Initialize simulator when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  const scheduler = new Scheduler()

  // Add process form handler
  document.getElementById("add-process").addEventListener("click", () => {
    const pid = document.getElementById("pid").value
    const arrivalTime = Number.parseInt(document.getElementById("arrival-time").value)
    const cpuBurst = Number.parseInt(document.getElementById("cpu-burst").value)
    const ioRequests = document.getElementById("io-requests").value

    // Validation
    if (!pid) {
      alert("Process ID is required.")
      return
    }

    // Check if CPU burst exceeds maximum
    if (cpuBurst > scheduler.maxCpuBurst) {
      alert(`CPU burst exceeds maximum limit of ${scheduler.maxCpuBurst} time units.`)
      return
    }

    // Validate I/O requests
    if (ioRequests.trim() !== "") {
      const requests = ioRequests.split(";")

      // Check if number of I/O requests exceeds maximum
      if (requests.length > scheduler.maxIoRequests) {
        alert(`Number of I/O requests exceeds maximum limit of ${scheduler.maxIoRequests} per process.`)
        return
      }

      for (const req of requests) {
        const [cpuTime, ioBurst] = req.split(",").map((val) => Number.parseInt(val.trim()))

        if (isNaN(cpuTime) || isNaN(ioBurst)) {
          alert("Invalid I/O request format. Please use the format: CPU time,I/O burst")
          return
        }

        if (cpuTime >= cpuBurst) {
          alert("I/O request CPU time must be less than total CPU burst.")
          return
        }
      }
    }

    // Check for duplicate PID
    if (scheduler.processes.some((p) => p.pid === pid)) {
      alert("Process ID must be unique.")
      return
    }

    // Check if we've reached the maximum number of processes
    if (scheduler.processes.length >= scheduler.maxProcesses) {
      alert(`Cannot add more processes. Maximum limit of ${scheduler.maxProcesses} processes reached.`)
      return
    }

    const process = new Process(pid, arrivalTime, cpuBurst, ioRequests)
    scheduler.addProcess(process)

    // Clear input fields
    document.getElementById("pid").value = ""
    document.getElementById("arrival-time").value = "0"
    document.getElementById("cpu-burst").value = "5"
    document.getElementById("io-requests").value = ""
  })

  // Clear all processes
  document.getElementById("clear-processes").addEventListener("click", () => {
    scheduler.clearProcesses()
  })

  // Start simulation
  document.getElementById("start-simulation").addEventListener("click", () => {
    scheduler.start()
  })

  // Pause simulation
  document.getElementById("pause-simulation").addEventListener("click", () => {
    scheduler.pause()
  })

  // Reset simulation
  document.getElementById("reset-simulation").addEventListener("click", () => {
    scheduler.reset()
  })

  // Simulation speed control
  document.getElementById("sim-speed").addEventListener("input", (e) => {
    const speed = Number.parseInt(e.target.value)
    scheduler.simulationSpeed = speed
    document.getElementById("speed-value").textContent = `${speed}ms`

    // Update interval if simulation is running
    if (scheduler.isRunning) {
      clearInterval(scheduler.simulationInterval)
      scheduler.simulationInterval = setInterval(() => scheduler.step(), speed)
    }
  })

  // Add example processes
  const exampleProcesses = [
    new Process("P1", 0, 8, "2,3;5,2"),
    new Process("P2", 1, 4, "1,2"),
    new Process("P3", 2, 9, "3,2;6,1"),
    // new Process("P4", 0, 5, "1,3;3,2"),
    // new Process("P5", 3, 10, "2,3;5,2;8,1"),
    // new Process("P6", 3, 11, "3,0;7,2"),
  ]

  for (const process of exampleProcesses) {
    scheduler.addProcess(process)
  }
})
