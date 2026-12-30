// Los seis motores de las carreras, simulados con firing-order (Meenic, licencia MIT): cada uno a vueltas fijas, con gas y sin gas, en trozos que se repiten sin costura
#define FIRING_ORDER_NO_APP
#include "firing-order.cpp"
#include <map>
int main(int, char** a) {
    auto L = makeEngines(); auto de = [&](const char* n) { for (auto& s : L) if (s.name == n) return s; std::abort(); };
    std::vector<std::pair<std::string, EngineSpec>> V; EngineSpec s;
    // tractor moderno: seis cilindros diesel con turbo y tubo vertical casi sin silenciador
    s = de("Semi-truck Diesel"); s.litres = 6.8; s.idle = 700; s.redline = 2300; s.inertia = 1.6; s.headerDia = .046; s.exhaust = {{.22, .07, 2600, .85}, {.8, .09, 5200, .96}, {.45, .17, 2600, .93}, {1.1, .09, 6000, .97}}; s.boostBar = 1.2; s.whistle = 1; s.mechLevel = .42; s.steep = 1.1; s.burnVar = .07; V.push_back({"trueno", s});
    // tractor antiguo: dos cilindros a 360 grados, sin turbo, tubo corto y mucho hierro
    s = de("1.9 TDI"); s.cyl = {{0, 0, .3, -1}, {360, 0, .42, -1}}; s.litres = 2.3; s.idle = 470; s.redline = 1850; s.inertia = 1.4; s.blown = Blown::None; s.boostBar = 0; s.breath = 1; s.headerDia = .042; s.exhaust = {{.35, .052, 6000, .95}, {.35, .1, 3000, .93}, {.75, .05, 7000, .97}}; s.pumpInjector = false; s.mechLevel = .6; s.burnVar = .12; s.steep = 1.2; s.chatter = .03; s.block = {{620, 1350, 2600}}; s.compression = 17; V.push_back({"chispas", s});
    // cosechadora: seis cilindros grandes, siempre altos de vueltas, escape con silenciador
    s = de("Semi-truck Diesel"); s.litres = 9; s.idle = 1250; s.redline = 2150; s.exhaust = {{.25, .075, 2400, .85}, {1.3, .11, 4000, .96}, {1.1, .3, 1700, .92}, {.7, .11, 4500, .97}}; s.whistle = 1.2; s.mechLevel = .7; s.block = {{520, 1200, 2300}}; V.push_back({"cosechadora", s});
    s = de("Semi-truck Diesel"); V.push_back({"camion", s});
    // utilitario: dos cilindros opuestos, pequeno, por aire, con silenciador de lata
    s = de("Cruiser V-twin"); s.cyl = {{0, 0, .55, -1}, {360, 0, .6, -1}}; s.litres = .6; s.boreStroke = 1.05; s.compression = 8.7; s.idle = 850; s.redline = 5800; s.inertia = .07; s.headerDia = .03; s.exhaust = {{.5, .034, 7000, .96}, {.4, .1, 2600, .92}, {.9, .032, 6000, .97}}; s.steep = 1; s.burnVar = .08; s.crackle = .1; s.mechLevel = .22; s.chatter = .03; s.inLevel = .5; s.deep = .7; s.block = {{950, 2100, 3900}}; V.push_back({"utilitario", s});
    s = de("Flat-plane V8"); V.push_back({"deportivo", s});
    for (auto& [id, sp] : V) for (int on = 1; on >= 0; --on) { const int N = on ? 6 : 4; for (int i = 0; i < N; ++i) {
        const double lo = sp.idle, hi = sp.redline * (on ? .97 : .9), rpm = lo * std::pow(hi / lo, i / (N - 1.0)), T = 120 / rpm; const long cyc = std::max(8L, std::lround(std::ceil(1.05 / T))), n = std::lround(cyc * T * RATE), xf = std::lround(std::max(2 * T, .05) * RATE);
        Engine e(sp); Studio st; st.volume = .9; e.warmStart(); const double gas = on ? (i == 0 ? .12 : .9) : 0; e.hold(rpm, gas);
        const long pre = std::lround(std::ceil(3.2 / T) * T * RATE); std::vector<float> b((pre + n + xf + 64) * 2); for (long k = 0; k < pre + n + xf; k += 32) { e.hold(rpm, gas); st.render(e, &b[k * 2], (int)std::min(32L, pre + n + xf + 64 - k)); }
        std::vector<float> m(n); for (long k = 0; k < n; ++k) { auto v = [&](long q) { return .5f * (b[2 * (pre + q)] + b[2 * (pre + q) + 1]); }; m[k] = k < xf ? v(k) * ((float)k / xf) + v(n + k) * (1 - (float)k / xf) : v(k); }
        char f[300]; std::snprintf(f, 300, "%s/%s_%d_%d.f32", a[1], id.c_str(), on, i); FILE* o = std::fopen(f, "wb"); std::fwrite(m.data(), 4, n, o); std::fclose(o); double r = 0, p = 0; for (float x : m) { r += x * x; p = std::max(p, (double)std::fabs(x)); }
        std::printf("%s %d %d %.3f %ld %.4f %.3f\n", id.c_str(), on, i, rpm, n, std::sqrt(r / n), p); std::fflush(stdout); } }
}
